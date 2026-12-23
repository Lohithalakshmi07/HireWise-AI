from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.candidate import Candidate
from app.models.job import JobDescription
from app.models.screening import ScreeningResult
from app.schemas.screening import (
    ScreeningCompareRequest,
    ScreeningCompareResponse,
    ScreeningMatchRequest,
    ScreeningMatchResponse,
    ScreeningResultCreate,
    ScreeningResultRead,
    ScreeningResultReviewUpdate,
    get_match_tier,
)
from app.services.auth_service import get_current_recruiter
from app.services.gemini_service import format_gemini_error
from app.services.matching_service import (
    MatchingError,
    build_ranked_items,
    compute_weighted_score,
    evaluate_candidate_job_match,
)

# All endpoints in this file will start with /api/screenings
router = APIRouter(
    prefix="/api/screenings",
    tags=["Screenings"],
    dependencies=[Depends(get_current_recruiter)],
)


def _get_screening_or_404(screening_id: int, db: Session) -> ScreeningResult:
    """Fetch one screening result by ID or raise a clear 404 error."""
    screening = db.get(ScreeningResult, screening_id)
    if screening is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Screening result with id {screening_id} was not found.",
        )
    return screening


def _ensure_candidate_exists(candidate_id: int, db: Session) -> None:
    """Verify the referenced candidate exists or raise 404."""
    if db.get(Candidate, candidate_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Candidate with id {candidate_id} was not found.",
        )


def _ensure_job_exists(job_id: int, db: Session) -> None:
    """Verify the referenced job description exists or raise 404."""
    if db.get(JobDescription, job_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Job description with id {job_id} was not found.",
        )


def calculate_total_score(payload: ScreeningResultCreate) -> float:
    """Calculate weighted total_score (0-100) using approved SCORING_WEIGHTS."""
    return compute_weighted_score(
        technical_skills_score=payload.technical_skills_score,
        relevant_experience_score=payload.relevant_experience_score,
        education_score=payload.education_score,
        projects_score=payload.projects_score,
        certifications_score=payload.certifications_score,
    )


@router.post(
    "/match",
    response_model=ScreeningMatchResponse,
    status_code=status.HTTP_201_CREATED,
)
def match_candidate_to_job(
    payload: ScreeningMatchRequest,
    db: Session = Depends(get_db),
) -> ScreeningMatchResponse:
    """Evaluate a candidate against a job description with Gemini and save the result."""
    candidate = db.get(Candidate, payload.candidate_id)
    if candidate is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Candidate with id {payload.candidate_id} was not found.",
        )

    job = db.get(JobDescription, payload.job_description_id)
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Job description with id {payload.job_description_id} was not found.",
        )

    existing = (
        db.query(ScreeningResult)
        .filter(
            ScreeningResult.candidate_id == candidate.id,
            ScreeningResult.job_description_id == job.id,
        )
        .first()
    )
    if existing is not None and not payload.rerun:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"A screening already exists for '{candidate.full_name}' on "
                f"'{job.title}' (Screening #{existing.id}). Use rerun to re-evaluate."
            ),
        )

    try:
        evaluation = evaluate_candidate_job_match(candidate, job)
    except MatchingError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Gemini matching failed: {format_gemini_error(exc)}",
        ) from exc

    is_rerun = existing is not None
    if existing is not None:
        existing.technical_skills_score = evaluation.technical_skills_score
        existing.relevant_experience_score = evaluation.relevant_experience_score
        existing.education_score = evaluation.education_score
        existing.projects_score = evaluation.projects_score
        existing.certifications_score = evaluation.certifications_score
        existing.total_score = evaluation.total_score
        existing.explanation = evaluation.explanation
        existing.human_review_status = "pending_review"
        existing.created_at = datetime.now(timezone.utc)
        screening = existing
    else:
        screening = ScreeningResult(
            candidate_id=candidate.id,
            job_description_id=job.id,
            technical_skills_score=evaluation.technical_skills_score,
            relevant_experience_score=evaluation.relevant_experience_score,
            education_score=evaluation.education_score,
            projects_score=evaluation.projects_score,
            certifications_score=evaluation.certifications_score,
            total_score=evaluation.total_score,
            explanation=evaluation.explanation,
            human_review_status="pending_review",
        )
        db.add(screening)

    db.commit()
    db.refresh(screening)

    return ScreeningMatchResponse(
        screening=ScreeningResultRead.model_validate(screening),
        strengths=evaluation.strengths,
        skill_gaps=evaluation.skill_gaps,
        match_tier=get_match_tier(screening.total_score),
        is_rerun=is_rerun,
    )


@router.post("/compare", response_model=ScreeningCompareResponse)
def compare_candidates_for_job(
    payload: ScreeningCompareRequest,
    db: Session = Depends(get_db),
) -> ScreeningCompareResponse:
    """Compare selected candidate screening results for a job, ranked highest first."""
    if len(set(payload.candidate_ids)) != len(payload.candidate_ids):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Duplicate candidate IDs are not allowed in comparison.",
        )

    job = db.get(JobDescription, payload.job_description_id)
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Job description with id {payload.job_description_id} was not found.",
        )

    for candidate_id in payload.candidate_ids:
        _ensure_candidate_exists(candidate_id, db)

    screenings = (
        db.query(ScreeningResult)
        .filter(
            ScreeningResult.job_description_id == payload.job_description_id,
            ScreeningResult.candidate_id.in_(payload.candidate_ids),
        )
        .all()
    )

    found_candidate_ids = {s.candidate_id for s in screenings}
    missing_screenings = [
        cid for cid in payload.candidate_ids if cid not in found_candidate_ids
    ]
    if missing_screenings:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=(
                f"No screening result found for candidate ID(s) {missing_screenings} "
                f"on job {payload.job_description_id}."
            ),
        )

    compared = build_ranked_items(screenings)
    return ScreeningCompareResponse(
        job_id=job.id,
        job_title=job.title,
        total_compared=len(compared),
        candidates=compared,
    )


@router.post("", response_model=ScreeningResultRead, status_code=status.HTTP_201_CREATED)
def create_screening(
    payload: ScreeningResultCreate,
    db: Session = Depends(get_db),
) -> ScreeningResult:
    """Create a screening result and compute its weighted total_score."""
    _ensure_candidate_exists(payload.candidate_id, db)
    _ensure_job_exists(payload.job_description_id, db)

    existing = (
        db.query(ScreeningResult)
        .filter(
            ScreeningResult.candidate_id == payload.candidate_id,
            ScreeningResult.job_description_id == payload.job_description_id,
        )
        .first()
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"A screening already exists for candidate {payload.candidate_id} "
                f"and job {payload.job_description_id} (Screening #{existing.id})."
            ),
        )

    data = payload.model_dump(exclude={"total_score"})
    data["total_score"] = calculate_total_score(payload)

    screening = ScreeningResult(**data)
    db.add(screening)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A screening already exists for this candidate and job.",
        ) from exc
    db.refresh(screening)
    return screening


@router.get("", response_model=list[ScreeningResultRead])
def list_screenings(db: Session = Depends(get_db)) -> list[ScreeningResult]:
    """Retrieve all screening results, newest first."""
    return (
        db.query(ScreeningResult)
        .order_by(ScreeningResult.created_at.desc())
        .all()
    )


@router.get("/candidate/{candidate_id}", response_model=list[ScreeningResultRead])
def list_screenings_by_candidate(
    candidate_id: int,
    db: Session = Depends(get_db),
) -> list[ScreeningResult]:
    """Retrieve all screening results for a specific candidate."""
    _ensure_candidate_exists(candidate_id, db)
    return (
        db.query(ScreeningResult)
        .filter(ScreeningResult.candidate_id == candidate_id)
        .order_by(ScreeningResult.created_at.desc())
        .all()
    )


@router.get("/job/{job_id}", response_model=list[ScreeningResultRead])
def list_screenings_by_job(
    job_id: int,
    db: Session = Depends(get_db),
) -> list[ScreeningResult]:
    """Retrieve all screening results for a specific job description."""
    _ensure_job_exists(job_id, db)
    return (
        db.query(ScreeningResult)
        .filter(ScreeningResult.job_description_id == job_id)
        .order_by(ScreeningResult.created_at.desc())
        .all()
    )


@router.get("/{screening_id}", response_model=ScreeningResultRead)
def get_screening(
    screening_id: int,
    db: Session = Depends(get_db),
) -> ScreeningResult:
    """Retrieve one screening result by its ID."""
    return _get_screening_or_404(screening_id, db)


@router.patch("/{screening_id}/review", response_model=ScreeningResultRead)
def update_screening_review(
    screening_id: int,
    payload: ScreeningResultReviewUpdate,
    db: Session = Depends(get_db),
) -> ScreeningResult:
    """Update only the human review status without altering scores or explanation."""
    screening = _get_screening_or_404(screening_id, db)
    screening.human_review_status = payload.human_review_status
    db.commit()
    db.refresh(screening)
    return screening


@router.delete("/{screening_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_screening(
    screening_id: int,
    db: Session = Depends(get_db),
) -> None:
    """Delete a screening result."""
    screening = _get_screening_or_404(screening_id, db)
    db.delete(screening)
    db.commit()
