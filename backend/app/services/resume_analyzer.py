import json

from pydantic import BaseModel, Field, ValidationError

from app.schemas.candidate import (
    CandidateCreate,
    CertificationItem,
    EducationItem,
    ExperienceItem,
    ProjectItem,
)
from app.services.gemini_service import generate_structured_json


class ResumeAnalysisError(Exception):
    """Raised when Gemini returns malformed or incomplete structured data."""


class ParsedResumeData(BaseModel):
    """Structured resume fields extracted by Gemini (without file metadata)."""

    full_name: str = Field(..., min_length=1, max_length=200)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=50)
    skills: list[str] = Field(default_factory=list)
    education: list[EducationItem] = Field(default_factory=list)
    experience: list[ExperienceItem] = Field(default_factory=list)
    projects: list[ProjectItem] = Field(default_factory=list)
    certifications: list[CertificationItem] = Field(default_factory=list)


def _build_resume_analysis_prompt(extracted_text: str) -> str:
    """Build a clear, bias-free prompt for structured resume extraction."""
    return (
        "Extract structured candidate information from the resume text below. "
        "Return only factual information explicitly present in the resume. "
        "Do not infer or include protected personal characteristics (such as age, gender, "
        "race, religion, marital status, or nationality). "
        "If an optional field (email, phone, institution, etc.) is not present, use null. "
        "If a list section (skills, education, experience, projects, certifications) has no entries, "
        "return an empty list [].\n\n"
        f"RESUME TEXT:\n{extracted_text}"
    )


def analyze_resume_text(extracted_text: str, original_filename: str) -> CandidateCreate:
    """Analyze extracted resume text with Gemini and validate via CandidateCreate."""
    prompt = _build_resume_analysis_prompt(extracted_text)
    raw_json = generate_structured_json(prompt, response_schema=ParsedResumeData)

    if not raw_json:
        raise ResumeAnalysisError("Gemini returned an empty response.")

    try:
        parsed_dict = json.loads(raw_json)
    except json.JSONDecodeError as exc:
        raise ResumeAnalysisError("Gemini returned malformed JSON.") from exc

    if not isinstance(parsed_dict, dict):
        raise ResumeAnalysisError("Gemini response must be a JSON object.")

    # Normalize null list fields to empty lists before Pydantic validation.
    for list_field in ("skills", "education", "experience", "projects", "certifications"):
        if parsed_dict.get(list_field) is None:
            parsed_dict[list_field] = []

    try:
        structured = ParsedResumeData.model_validate(parsed_dict)
        candidate_payload = CandidateCreate(
            **structured.model_dump(),
            original_filename=original_filename,
            extracted_text=extracted_text,
        )
    except ValidationError as exc:
        raise ResumeAnalysisError(
            f"Gemini response is missing required fields or has invalid format: {exc.errors()[0]['msg']}"
        ) from exc

    return candidate_payload
