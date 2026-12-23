from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class EducationItem(BaseModel):
    """One educational qualification entry extracted from a resume."""

    degree: str = Field(..., min_length=1)
    institution: str | None = None
    field_of_study: str | None = None
    graduation_year: str | None = None


class ExperienceItem(BaseModel):
    """One professional experience entry extracted from a resume."""

    role: str = Field(..., min_length=1)
    company: str | None = None
    duration: str | None = None
    description: str | None = None


class ProjectItem(BaseModel):
    """One project entry extracted from a resume."""

    name: str = Field(..., min_length=1)
    description: str | None = None
    technologies: list[str] = Field(default_factory=list)


class CertificationItem(BaseModel):
    """One certification entry extracted from a resume."""

    name: str = Field(..., min_length=1)
    issuer: str | None = None
    year: str | None = None


class CandidateBase(BaseModel):
    """Shared fields for creating and reading a candidate profile."""

    full_name: str = Field(..., min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=50)
    skills: list[str] = Field(default_factory=list)
    education: list[EducationItem] = Field(default_factory=list)
    experience: list[ExperienceItem] = Field(default_factory=list)
    projects: list[ProjectItem] = Field(default_factory=list)
    certifications: list[CertificationItem] = Field(default_factory=list)
    original_filename: str = Field(..., min_length=1, max_length=255)
    resume_hash: str | None = Field(default=None, max_length=64)
    extracted_text: str = Field(..., min_length=1)


class CandidateCreate(CandidateBase):
    """Schema used when saving a newly parsed candidate profile."""


class CandidateUpdate(BaseModel):
    """Schema used when updating parts of a candidate profile (all fields optional)."""

    full_name: str | None = Field(default=None, min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=50)
    skills: list[str] | None = None
    education: list[EducationItem] | None = None
    experience: list[ExperienceItem] | None = None
    projects: list[ProjectItem] | None = None
    certifications: list[CertificationItem] | None = None


class CandidateRead(CandidateBase):
    """Schema used when returning a candidate profile from the database/API."""

    id: int
    created_at: datetime

    # Lets Pydantic read data directly from a SQLAlchemy Candidate object.
    model_config = ConfigDict(from_attributes=True)
