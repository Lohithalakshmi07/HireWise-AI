from datetime import datetime, timezone
from typing import Any

from sqlalchemy import JSON, DateTime, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utc_now() -> datetime:
    """Return the current UTC timestamp (Python 3.12-friendly)."""
    return datetime.now(timezone.utc)


def normalize_email(email: str | None) -> str | None:
    """Normalize an email address for duplicate detection."""
    if email is None:
        return None
    cleaned = email.strip().lower()
    return cleaned or None


class Candidate(Base):
    """Stores a parsed candidate profile extracted from an uploaded resume."""

    __tablename__ = "candidates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    normalized_email: Mapped[str | None] = mapped_column(
        String(255), nullable=True, unique=True, index=True
    )
    phone: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # JSON columns store clean lists/dictionaries on both SQLite and PostgreSQL.
    skills: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    education: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    experience: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    projects: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    certifications: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)

    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    resume_hash: Mapped[str | None] = mapped_column(
        String(64), nullable=True, unique=True, index=True
    )
    extracted_text: Mapped[str] = mapped_column(Text, nullable=False)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=_utc_now
    )

    # One candidate can be screened against many job descriptions.
    # Deleting a candidate also deletes their linked screening results.
    screening_results: Mapped[list["ScreeningResult"]] = relationship(
        back_populates="candidate",
        cascade="all, delete-orphan",
    )
