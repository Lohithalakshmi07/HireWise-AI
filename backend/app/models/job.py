from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utc_now() -> datetime:
    """Return the current UTC timestamp (Python 3.12-friendly)."""
    return datetime.now(timezone.utc)


class JobDescription(Base):
    """Stores a job opening and its key screening requirements."""

    __tablename__ = "job_descriptions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    company_name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    required_skills: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    required_experience: Mapped[str | None] = mapped_column(String(200), nullable=True)
    required_education: Mapped[str | None] = mapped_column(String(200), nullable=True)
    responsibilities: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now, onupdate=_utc_now
    )

    # One job description can have many screening results.
    # Deleting a job also deletes its linked screening results.
    screening_results: Mapped[list["ScreeningResult"]] = relationship(
        back_populates="job_description",
        cascade="all, delete-orphan",
    )
