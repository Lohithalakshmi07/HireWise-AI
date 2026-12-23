from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.candidate import Candidate, normalize_email
from app.schemas.candidate import CandidateCreate, CandidateRead, CandidateUpdate
from app.services.auth_service import get_current_recruiter

# All endpoints in this file will start with /api/candidates
router = APIRouter(
    prefix="/api/candidates",
    tags=["Candidates"],
    dependencies=[Depends(get_current_recruiter)],
)


def _get_candidate_or_404(candidate_id: int, db: Session) -> Candidate:
    """Helper to fetch one candidate or return a clear 404 error."""
    candidate = db.get(Candidate, candidate_id)
    if candidate is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Candidate with id {candidate_id} was not found.",
        )
    return candidate


@router.post("", response_model=CandidateRead, status_code=status.HTTP_201_CREATED)
def create_candidate(
    payload: CandidateCreate,
    db: Session = Depends(get_db),
) -> Candidate:
    """Create and save a candidate profile using reviewed candidate information."""
    norm_email = normalize_email(payload.email)
    if norm_email is not None:
        existing_email = (
            db.query(Candidate)
            .filter(Candidate.normalized_email == norm_email)
            .first()
        )
        if existing_email is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"A candidate with email '{norm_email}' already exists "
                    f"(ID #{existing_email.id}: {existing_email.full_name}). "
                    "Use the existing candidate profile to screen for additional jobs."
                ),
            )

    if payload.resume_hash:
        existing_resume = (
            db.query(Candidate)
            .filter(Candidate.resume_hash == payload.resume_hash)
            .first()
        )
        if existing_resume is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Duplicate resume detected: this file already belongs to "
                    f"candidate '{existing_resume.full_name}' (ID #{existing_resume.id})."
                ),
            )

    data = payload.model_dump()
    data["email"] = payload.email.strip() if payload.email and payload.email.strip() else None
    data["normalized_email"] = norm_email

    candidate = Candidate(**data)
    db.add(candidate)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate candidate email or resume file detected.",
        ) from exc
    db.refresh(candidate)
    return candidate


@router.get("", response_model=list[CandidateRead])
def list_candidates(db: Session = Depends(get_db)) -> list[Candidate]:
    """List all candidates, newest first."""
    return db.query(Candidate).order_by(Candidate.created_at.desc()).all()


@router.get("/{candidate_id}", response_model=CandidateRead)
def get_candidate(candidate_id: int, db: Session = Depends(get_db)) -> Candidate:
    """Get a single candidate profile by its ID."""
    return _get_candidate_or_404(candidate_id, db)


@router.put("/{candidate_id}", response_model=CandidateRead)
def update_candidate(
    candidate_id: int,
    payload: CandidateUpdate,
    db: Session = Depends(get_db),
) -> Candidate:
    """Update only the fields provided for an existing candidate."""
    candidate = _get_candidate_or_404(candidate_id, db)

    # exclude_unset=True updates only the fields the caller actually sent.
    updates = payload.model_dump(exclude_unset=True)
    if "email" in updates:
        norm_email = normalize_email(updates["email"])
        if norm_email is not None:
            existing = (
                db.query(Candidate)
                .filter(
                    Candidate.normalized_email == norm_email,
                    Candidate.id != candidate_id,
                )
                .first()
            )
            if existing is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Another candidate with email '{norm_email}' already exists.",
                )
        updates["email"] = (
            updates["email"].strip()
            if updates["email"] and updates["email"].strip()
            else None
        )
        updates["normalized_email"] = norm_email

    for field, value in updates.items():
        setattr(candidate, field, value)

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate candidate email detected.",
        ) from exc
    db.refresh(candidate)
    return candidate


@router.delete("/{candidate_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_candidate(
    candidate_id: int,
    db: Session = Depends(get_db),
) -> None:
    """Delete a candidate (and any linked screening results)."""
    candidate = _get_candidate_or_404(candidate_id, db)
    db.delete(candidate)
    db.commit()
