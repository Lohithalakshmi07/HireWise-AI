from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.job import JobDescription
from app.models.screening import ScreeningResult
from app.schemas.job import (
    JobDescriptionCreate,
    JobDescriptionRead,
    JobDescriptionUpdate,
)
from app.schemas.screening import JobRankingsResponse
from app.services.auth_service import get_current_recruiter
from app.services.matching_service import build_ranked_items

# All endpoints in this file will start with /api/jobs
router = APIRouter(
    prefix="/api/jobs",
    tags=["Job Descriptions"],
    dependencies=[Depends(get_current_recruiter)],
)


def _get_job_or_404(job_id: int, db: Session) -> JobDescription:
    """Helper to fetch one job description or return a clear 404 error."""
    job = db.get(JobDescription, job_id)
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Job description with id {job_id} was not found.",
        )
    return job


@router.post("", response_model=JobDescriptionRead, status_code=status.HTTP_201_CREATED)
def create_job(
    payload: JobDescriptionCreate,
    db: Session = Depends(get_db),
) -> JobDescription:
    """Create and save a new job description."""
    job = JobDescription(**payload.model_dump())
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


@router.get("", response_model=list[JobDescriptionRead])
def list_jobs(db: Session = Depends(get_db)) -> list[JobDescription]:
    """List all job descriptions, newest first."""
    return db.query(JobDescription).order_by(JobDescription.created_at.desc()).all()


@router.get("/{job_id}", response_model=JobDescriptionRead)
def get_job(job_id: int, db: Session = Depends(get_db)) -> JobDescription:
    """Get a single job description by its ID."""
    return _get_job_or_404(job_id, db)


@router.put("/{job_id}", response_model=JobDescriptionRead)
def update_job(
    job_id: int,
    payload: JobDescriptionUpdate,
    db: Session = Depends(get_db),
) -> JobDescription:
    """Update only the fields provided for an existing job description."""
    job = _get_job_or_404(job_id, db)

    # exclude_unset=True updates only the fields the user actually sent.
    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(job, field, value)

    db.commit()
    db.refresh(job)
    return job


@router.delete("/{job_id}")
def delete_job(job_id: int, db: Session = Depends(get_db)) -> dict[str, int | str]:
    """Delete a job description (and any linked screening results)."""
    job = _get_job_or_404(job_id, db)
    db.delete(job)
    db.commit()
    return {
        "message": "Job description deleted successfully.",
        "id": job_id,
    }


@router.get("/{job_id}/rankings", response_model=JobRankingsResponse)
def get_job_rankings(
    job_id: int,
    db: Session = Depends(get_db),
) -> JobRankingsResponse:
    """Rank all screened candidates for a job by total_score (highest first)."""
    job = _get_job_or_404(job_id, db)
    screenings = (
        db.query(ScreeningResult)
        .filter(ScreeningResult.job_description_id == job_id)
        .all()
    )
    ranked = build_ranked_items(screenings)
    return JobRankingsResponse(
        job_id=job.id,
        job_title=job.title,
        total_candidates=len(ranked),
        rankings=ranked,
    )
