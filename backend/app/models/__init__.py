"""SQLAlchemy models package.

Importing all models here ensures SQLAlchemy registers every table with
`Base.metadata` before calling `create_tables()`.
"""

from sqlalchemy import inspect, text

from app.database import Base, engine
from app.models.candidate import Candidate
from app.models.job import JobDescription
from app.models.recruiter import Recruiter
from app.models.screening import ScreeningResult


def _ensure_schema_updates() -> None:
    """Add new columns/indexes to existing tables when upgrading an existing DB."""
    inspector = inspect(engine)
    table_names = set(inspector.get_table_names())

    if "candidates" in table_names:
        existing_cols = {col["name"] for col in inspector.get_columns("candidates")}
        with engine.begin() as conn:
            if "normalized_email" not in existing_cols:
                conn.execute(
                    text("ALTER TABLE candidates ADD COLUMN normalized_email VARCHAR(255)")
                )
                conn.execute(
                    text(
                        "UPDATE candidates SET normalized_email = LOWER(TRIM(email)) "
                        "WHERE email IS NOT NULL AND TRIM(email) != ''"
                    )
                )
            if "resume_hash" not in existing_cols:
                conn.execute(
                    text("ALTER TABLE candidates ADD COLUMN resume_hash VARCHAR(64)")
                )

    if "screening_results" in table_names:
        with engine.begin() as conn:
            # Remove legacy duplicate (candidate_id, job_description_id) rows, keeping the latest id
            conn.execute(
                text(
                    "DELETE FROM screening_results "
                    "WHERE id NOT IN ("
                    "  SELECT MAX(id) FROM screening_results "
                    "  GROUP BY candidate_id, job_description_id"
                    ")"
                )
            )
            conn.execute(
                text(
                    "CREATE UNIQUE INDEX IF NOT EXISTS uq_screening_candidate_job "
                    "ON screening_results (candidate_id, job_description_id)"
                )
            )


def create_tables() -> None:
    """Create all registered database tables if they do not exist yet."""
    Base.metadata.create_all(bind=engine)
    _ensure_schema_updates()


__all__ = [
    "Base",
    "JobDescription",
    "Candidate",
    "Recruiter",
    "ScreeningResult",
    "create_tables",
]
