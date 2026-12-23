from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

# Approved five-category scoring weights (stored as constants for reference only;
# the scoring calculation logic itself will be implemented in Phase 3).
SCORING_WEIGHTS: dict[str, float] = {
    "technical_skills": 0.40,     # 40%
    "relevant_experience": 0.25,  # 25%
    "education": 0.15,            # 15%
    "projects": 0.15,             # 15%
    "certifications": 0.05,       # 5%
}

HumanReviewStatus = Literal["pending_review", "reviewed", "shortlisted", "rejected"]
MatchTier = Literal["strong", "moderate", "low"]

# Documented match tier score ranges (0-100 scale):
# - Strong Match:   75.0 - 100.0
# - Moderate Match: 50.0 - 74.99
# - Low Match:       0.0 - 49.99
STRONG_MATCH_MIN_SCORE = 75.0
MODERATE_MATCH_MIN_SCORE = 50.0


def get_match_tier(total_score: float) -> MatchTier:
    """Classify a weighted total_score into Strong, Moderate, or Low Match."""
    if total_score >= STRONG_MATCH_MIN_SCORE:
        return "strong"
    if total_score >= MODERATE_MATCH_MIN_SCORE:
        return "moderate"
    return "low"


class ScreeningResultBase(BaseModel):
    """Shared fields for a candidate-job screening result."""

    candidate_id: int = Field(..., ge=1)
    job_description_id: int = Field(..., ge=1)

    # Category scores on a 0-100 scale.
    technical_skills_score: float = Field(..., ge=0.0, le=100.0, description="Weight: 40%")
    relevant_experience_score: float = Field(..., ge=0.0, le=100.0, description="Weight: 25%")
    education_score: float = Field(..., ge=0.0, le=100.0, description="Weight: 15%")
    projects_score: float = Field(..., ge=0.0, le=100.0, description="Weight: 15%")
    certifications_score: float = Field(..., ge=0.0, le=100.0, description="Weight: 5%")

    total_score: float = Field(..., ge=0.0, le=100.0, description="Weighted total score (0-100)")
    explanation: str = Field(..., min_length=1, description="Explainable screening summary")
    human_review_status: HumanReviewStatus = Field(
        default="pending_review",
        description="Recruiter review status (AI never makes final hiring decisions).",
    )


class ScreeningResultCreate(ScreeningResultBase):
    """Schema used when saving a new screening result.

    `total_score` is optional on input because the API calculates it from the
    five category scores using SCORING_WEIGHTS.
    """

    total_score: float | None = Field(
        default=None,
        ge=0.0,
        le=100.0,
        description="Optional on input; computed by the API from category scores.",
    )


class ScreeningResultReviewUpdate(BaseModel):
    """Schema used when a human recruiter updates the review status."""

    human_review_status: HumanReviewStatus


class ScreeningResultRead(ScreeningResultBase):
    """Schema used when returning a screening result from the database/API."""

    id: int
    created_at: datetime

    # Lets Pydantic read data directly from a SQLAlchemy ScreeningResult object.
    model_config = ConfigDict(from_attributes=True)


class ScreeningMatchRequest(BaseModel):
    """Request payload for AI candidate-job matching."""

    candidate_id: int = Field(..., ge=1)
    job_description_id: int = Field(..., ge=1)
    rerun: bool = Field(
        default=False,
        description="Set true to re-evaluate and replace an existing screening for this candidate and job.",
    )


class ScreeningMatchResponse(BaseModel):
    """Response returned by POST /api/screenings/match."""

    screening: ScreeningResultRead
    strengths: list[str] = Field(default_factory=list)
    skill_gaps: list[str] = Field(default_factory=list)
    match_tier: MatchTier = "low"
    is_rerun: bool = False


class CandidateSummary(BaseModel):
    """Job-relevant candidate details returned in ranking and comparison views."""

    id: int
    full_name: str
    email: str | None = None
    skills: list[str] = Field(default_factory=list)
    original_filename: str

    model_config = ConfigDict(from_attributes=True)


class RankedCandidateItem(BaseModel):
    """One candidate's ranked screening breakdown for a job."""

    rank: int
    screening_id: int
    candidate: CandidateSummary
    technical_skills_score: float
    relevant_experience_score: float
    education_score: float
    projects_score: float
    certifications_score: float
    total_score: float
    human_review_status: HumanReviewStatus
    strengths: list[str] = Field(default_factory=list)
    skill_gaps: list[str] = Field(default_factory=list)
    explanation: str
    created_at: datetime


class JobRankingsResponse(BaseModel):
    """Response returned by GET /api/jobs/{job_id}/rankings."""

    job_id: int
    job_title: str
    total_candidates: int
    rankings: list[RankedCandidateItem]


class ScreeningCompareRequest(BaseModel):
    """Request payload for POST /api/screenings/compare."""

    job_description_id: int = Field(..., ge=1)
    candidate_ids: list[int] = Field(..., min_length=2)


class ScreeningCompareResponse(BaseModel):
    """Response returned by POST /api/screenings/compare."""

    job_id: int
    job_title: str
    total_compared: int
    candidates: list[RankedCandidateItem]
