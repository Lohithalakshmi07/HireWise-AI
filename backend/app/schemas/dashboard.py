from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.screening import HumanReviewStatus


class DashboardScreeningBreakdown(BaseModel):
    """Count and percentage for one human review status."""

    status: HumanReviewStatus
    label: str
    count: int
    percentage: int


class DashboardRankedPreview(BaseModel):
    """Top-ranked screening preview for the dashboard."""

    rank: int
    screening_id: int
    candidate_id: int
    candidate_name: str
    job_id: int
    job_title: str
    total_score: float
    technical_skills_score: float
    relevant_experience_score: float
    human_review_status: HumanReviewStatus


class DashboardRecentCandidate(BaseModel):
    """Recent candidate row for the dashboard table."""

    id: int
    full_name: str
    top_skills: list[str] = Field(default_factory=list)
    latest_job_title: str | None = None
    latest_match_score: float | None = None
    latest_review_status: HumanReviewStatus | None = None
    created_at: datetime


class DashboardSummaryResponse(BaseModel):
    """Database-backed dashboard metrics, summaries, and rankings."""

    active_jobs_count: int
    total_candidates_count: int
    total_screenings_count: int
    pending_reviews_count: int
    average_match_score: float | None
    screening_summary: list[DashboardScreeningBreakdown]
    ranking_overview: list[DashboardRankedPreview]
    recent_candidates: list[DashboardRecentCandidate]
