from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class JobDescriptionBase(BaseModel):
    """Shared fields for creating and reading a job description."""

    title: str = Field(..., min_length=1, max_length=200, description="Job title")
    company_name: str | None = Field(default=None, max_length=200, description="Optional company name")
    description: str = Field(..., min_length=1, description="Full job description text")
    required_skills: list[str] = Field(default_factory=list, description="Required technical skills")
    required_experience: str | None = Field(
        default=None, max_length=200, description="Required experience (e.g. '2+ years')"
    )
    required_education: str | None = Field(
        default=None, max_length=200, description="Required education (e.g. 'Bachelor in CS')"
    )
    responsibilities: list[str] = Field(default_factory=list, description="Key job responsibilities")


class JobDescriptionCreate(JobDescriptionBase):
    """Schema used when creating a new job description."""


class JobDescriptionUpdate(BaseModel):
    """Schema used when updating an existing job description (all fields optional)."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    company_name: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, min_length=1)
    required_skills: list[str] | None = None
    required_experience: str | None = Field(default=None, max_length=200)
    required_education: str | None = Field(default=None, max_length=200)
    responsibilities: list[str] | None = None


class JobDescriptionRead(JobDescriptionBase):
    """Schema used when returning a job description from the database/API."""

    id: int
    created_at: datetime
    updated_at: datetime

    # Lets Pydantic read data directly from a SQLAlchemy JobDescription object.
    model_config = ConfigDict(from_attributes=True)
