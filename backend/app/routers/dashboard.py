from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.candidate import Candidate
from app.models.job import JobDescription
from app.models.screening import ScreeningResult
from app.schemas.dashboard import (
    DashboardRankedPreview,
    DashboardRecentCandidate,
    DashboardScreeningBreakdown,
    DashboardSummaryResponse,
)
from app.services.auth_service import get_current_recruiter

router = APIRouter(
    prefix="/api/dashboard",
    tags=["Dashboard"],
    dependencies=[Depends(get_current_recruiter)],
)

_STATUS_ORDER = [
    ("pending_review", "Pending Review"),
    ("reviewed", "Reviewed"),
    ("shortlisted", "Approved"),
    ("rejected", "Rejected"),
]


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_dashboard_summary(
    db: Session = Depends(get_db),
) -> DashboardSummaryResponse:
    """Return real database-backed dashboard statistics, summaries, and rankings."""
    jobs = db.query(JobDescription).all()
    candidates = (
        db.query(Candidate).order_by(Candidate.created_at.desc(), Candidate.id.desc()).all()
    )
    screenings = (
        db.query(ScreeningResult)
        .order_by(ScreeningResult.total_score.desc(), ScreeningResult.created_at.desc())
        .all()
    )

    active_jobs_count = len(jobs)
    total_candidates_count = len(candidates)
    total_screenings_count = len(screenings)

    pending_reviews_count = sum(
        1 for item in screenings if item.human_review_status == "pending_review"
    )
    average_match_score = (
        round(
            sum(item.total_score for item in screenings) / total_screenings_count,
            1,
        )
        if total_screenings_count > 0
        else None
    )

    status_counts = {key: 0 for key, _ in _STATUS_ORDER}
    for item in screenings:
        if item.human_review_status in status_counts:
            status_counts[item.human_review_status] += 1

    screening_summary = [
        DashboardScreeningBreakdown(
            status=status_key,
            label=label,
            count=status_counts[status_key],
            percentage=(
                round((status_counts[status_key] / total_screenings_count) * 100)
                if total_screenings_count > 0
                else 0
            ),
        )
        for status_key, label in _STATUS_ORDER
    ]

    job_map = {job.id: job for job in jobs}
    candidate_map = {cand.id: cand for cand in candidates}

    ranking_overview: list[DashboardRankedPreview] = []
    for idx, item in enumerate(screenings[:5], start=1):
        cand = candidate_map.get(item.candidate_id)
        job = job_map.get(item.job_description_id)
        ranking_overview.append(
            DashboardRankedPreview(
                rank=idx,
                screening_id=item.id,
                candidate_id=item.candidate_id,
                candidate_name=cand.full_name if cand else f"Candidate #{item.candidate_id}",
                job_id=item.job_description_id,
                job_title=job.title if job else f"Job #{item.job_description_id}",
                total_score=round(item.total_score, 1),
                technical_skills_score=round(item.technical_skills_score, 0),
                relevant_experience_score=round(item.relevant_experience_score, 0),
                human_review_status=item.human_review_status,
            )
        )

    latest_screening_by_candidate: dict[int, ScreeningResult] = {}
    for item in sorted(
        screenings,
        key=lambda s: (s.created_at, s.id),
        reverse=True,
    ):
        if item.candidate_id not in latest_screening_by_candidate:
            latest_screening_by_candidate[item.candidate_id] = item

    recent_candidates: list[DashboardRecentCandidate] = []
    for cand in candidates[:5]:
        latest = latest_screening_by_candidate.get(cand.id)
        latest_job = job_map.get(latest.job_description_id) if latest else None
        recent_candidates.append(
            DashboardRecentCandidate(
                id=cand.id,
                full_name=cand.full_name,
                top_skills=(cand.skills or [])[:3],
                latest_job_title=latest_job.title if latest_job else None,
                latest_match_score=round(latest.total_score, 1) if latest else None,
                latest_review_status=latest.human_review_status if latest else None,
                created_at=cand.created_at,
            )
        )

    return DashboardSummaryResponse(
        active_jobs_count=active_jobs_count,
        total_candidates_count=total_candidates_count,
        total_screenings_count=total_screenings_count,
        pending_reviews_count=pending_reviews_count,
        average_match_score=average_match_score,
        screening_summary=screening_summary,
        ranking_overview=ranking_overview,
        recent_candidates=recent_candidates,
    )
