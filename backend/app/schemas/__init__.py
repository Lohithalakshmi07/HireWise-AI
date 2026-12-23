"""Pydantic schemas package for HireWise AI."""

from app.schemas.candidate import (
    CandidateBase,
    CandidateCreate,
    CandidateRead,
    CandidateUpdate,
    CertificationItem,
    EducationItem,
    ExperienceItem,
    ProjectItem,
)
from app.schemas.job import (
    JobDescriptionBase,
    JobDescriptionCreate,
    JobDescriptionRead,
    JobDescriptionUpdate,
)
from app.schemas.screening import (
    SCORING_WEIGHTS,
    HumanReviewStatus,
    ScreeningResultBase,
    ScreeningResultCreate,
    ScreeningResultRead,
    ScreeningResultReviewUpdate,
)

__all__ = [
    "JobDescriptionBase",
    "JobDescriptionCreate",
    "JobDescriptionUpdate",
    "JobDescriptionRead",
    "EducationItem",
    "ExperienceItem",
    "ProjectItem",
    "CertificationItem",
    "CandidateBase",
    "CandidateCreate",
    "CandidateUpdate",
    "CandidateRead",
    "SCORING_WEIGHTS",
    "HumanReviewStatus",
    "ScreeningResultBase",
    "ScreeningResultCreate",
    "ScreeningResultReviewUpdate",
    "ScreeningResultRead",
]
