from datetime import datetime, timezone

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utc_now() -> datetime:
    """Return the current UTC timestamp (Python 3.12-friendly)."""
    return datetime.now(timezone.utc)


class ScreeningResult(Base):
    """Stores the explainable AI screening result for one candidate-job pair.

    Approved 5-category scoring weights (stored for reference; calculation
    logic will be implemented later in Phase 3):
      - Technical Skills:     40%
      - Relevant Experience:  25%
      - Education:            15%
      - Projects:             15%
      - Certifications:        5%
    """

    __tablename__ = "screening_results"
    __table_args__ = (
        UniqueConstraint(
            "candidate_id",
            "job_description_id",
            name="uq_screening_candidate_job",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)

    # Foreign keys link this result to exactly one Candidate and one JobDescription.
    candidate_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("candidates.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    job_description_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("job_descriptions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Five category scores (0-100 scale each).
    technical_skills_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)     # 40%
    relevant_experience_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)  # 25%
    education_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)            # 15%
    projects_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)             # 15%
    certifications_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)       # 5%

    # Overall weighted score (0-100 scale).
    total_score: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)

    # Clear explanation so recruiters understand *why* the candidate scored this way.
    explanation: Mapped[str] = mapped_column(Text, nullable=False)

    # AI recommendations are always subject to human review.
    human_review_status: Mapped[str] = mapped_column(
        String(50), nullable=False, default="pending_review"
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    # Relationships allow easy access like result.candidate or result.job_description.
    candidate: Mapped["Candidate"] = relationship(back_populates="screening_results")
    job_description: Mapped["JobDescription"] = relationship(back_populates="screening_results")
