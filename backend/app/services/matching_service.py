import json
from dataclasses import dataclass

from pydantic import BaseModel, Field, ValidationError

from app.models.candidate import Candidate
from app.models.job import JobDescription
from app.models.screening import ScreeningResult
from app.schemas.screening import SCORING_WEIGHTS, CandidateSummary, RankedCandidateItem
from app.services.gemini_service import generate_structured_json


class MatchingError(Exception):
    """Raised when Gemini returns malformed or invalid matching output."""


class AIMatchEvaluation(BaseModel):
    """Structured evaluation returned by Gemini for one candidate-job pair."""

    technical_skills_score: float = Field(..., ge=0.0, le=100.0)
    relevant_experience_score: float = Field(..., ge=0.0, le=100.0)
    education_score: float = Field(..., ge=0.0, le=100.0)
    projects_score: float = Field(..., ge=0.0, le=100.0)
    certifications_score: float = Field(..., ge=0.0, le=100.0)
    strengths: list[str] = Field(default_factory=list)
    skill_gaps: list[str] = Field(default_factory=list)
    explanation: str = Field(..., min_length=1)


@dataclass
class MatchEvaluationResult:
    """Validated category scores, Python-computed total score, and evidence."""

    technical_skills_score: float
    relevant_experience_score: float
    education_score: float
    projects_score: float
    certifications_score: float
    total_score: float
    strengths: list[str]
    skill_gaps: list[str]
    explanation: str


def compute_weighted_score(
    technical_skills_score: float,
    relevant_experience_score: float,
    education_score: float,
    projects_score: float,
    certifications_score: float,
) -> float:
    """Calculate weighted total_score (0-100) using approved SCORING_WEIGHTS."""
    weighted = (
        technical_skills_score * SCORING_WEIGHTS["technical_skills"]
        + relevant_experience_score * SCORING_WEIGHTS["relevant_experience"]
        + education_score * SCORING_WEIGHTS["education"]
        + projects_score * SCORING_WEIGHTS["projects"]
        + certifications_score * SCORING_WEIGHTS["certifications"]
    )
    return round(weighted, 2)


def _build_matching_prompt(candidate: Candidate, job: JobDescription) -> str:
    """Build a fair, evidence-based matching prompt without personal identifiers."""
    candidate_profile = {
        "skills": candidate.skills or [],
        "education": candidate.education or [],
        "experience": candidate.experience or [],
        "projects": candidate.projects or [],
        "certifications": candidate.certifications or [],
    }
    job_profile = {
        "title": job.title,
        "company_name": job.company_name,
        "description": job.description,
        "required_skills": job.required_skills or [],
        "required_experience": job.required_experience,
        "required_education": job.required_education,
        "responsibilities": job.responsibilities or [],
    }

    return (
        "You are an objective hiring assistant. Compare the candidate's job-relevant "
        "qualifications against the job description and score each category from 0 to 100:\n"
        "- technical_skills_score (weight 40%)\n"
        "- relevant_experience_score (weight 25%)\n"
        "- education_score (weight 15%)\n"
        "- projects_score (weight 15%)\n"
        "- certifications_score (weight 5%)\n\n"
        "Rules:\n"
        "1. Base every score, strength, skill gap, and explanation strictly on evidence "
        "present in the candidate profile and job description.\n"
        "2. Do NOT use, mention, or infer protected personal characteristics (age, gender, "
        "race, ethnicity, religion, marital status, disability, or nationality).\n"
        "3. Do NOT make a final hiring decision; a human recruiter will review the result.\n"
        "4. Return JSON matching the requested schema.\n\n"
        f"JOB DESCRIPTION:\n{json.dumps(job_profile, indent=2)}\n\n"
        f"CANDIDATE QUALIFICATIONS:\n{json.dumps(candidate_profile, indent=2)}"
    )


def _format_explanation(evaluation: AIMatchEvaluation) -> str:
    """Combine the explanation, strengths, and skill gaps for persistent storage."""
    sections = [evaluation.explanation.strip()]
    if evaluation.strengths:
        sections.append("Strengths: " + "; ".join(evaluation.strengths))
    if evaluation.skill_gaps:
        sections.append("Skill Gaps: " + "; ".join(evaluation.skill_gaps))
    return "\n\n".join(sections)


def evaluate_candidate_job_match(
    candidate: Candidate,
    job: JobDescription,
) -> MatchEvaluationResult:
    """Run Gemini evaluation, validate scores, and compute weighted total_score."""
    prompt = _build_matching_prompt(candidate, job)
    raw_json = generate_structured_json(prompt, response_schema=AIMatchEvaluation)

    if not raw_json:
        raise MatchingError("Gemini returned an empty matching response.")

    try:
        parsed_dict = json.loads(raw_json)
    except json.JSONDecodeError as exc:
        raise MatchingError("Gemini returned malformed JSON during matching.") from exc

    if not isinstance(parsed_dict, dict):
        raise MatchingError("Gemini matching response must be a JSON object.")

    for list_field in ("strengths", "skill_gaps"):
        if parsed_dict.get(list_field) is None:
            parsed_dict[list_field] = []

    try:
        evaluation = AIMatchEvaluation.model_validate(parsed_dict)
    except ValidationError as exc:
        raise MatchingError(
            f"Gemini matching response failed validation: {exc.errors()[0]['msg']}"
        ) from exc

    total_score = compute_weighted_score(
        technical_skills_score=evaluation.technical_skills_score,
        relevant_experience_score=evaluation.relevant_experience_score,
        education_score=evaluation.education_score,
        projects_score=evaluation.projects_score,
        certifications_score=evaluation.certifications_score,
    )

    return MatchEvaluationResult(
        technical_skills_score=round(evaluation.technical_skills_score, 2),
        relevant_experience_score=round(evaluation.relevant_experience_score, 2),
        education_score=round(evaluation.education_score, 2),
        projects_score=round(evaluation.projects_score, 2),
        certifications_score=round(evaluation.certifications_score, 2),
        total_score=total_score,
        strengths=evaluation.strengths,
        skill_gaps=evaluation.skill_gaps,
        explanation=_format_explanation(evaluation),
    )


def extract_strengths_and_gaps(explanation: str) -> tuple[list[str], list[str]]:
    """Parse Strengths and Skill Gaps lines from a stored explanation if present."""
    strengths: list[str] = []
    skill_gaps: list[str] = []
    for line in explanation.splitlines():
        stripped = line.strip()
        if stripped.startswith("Strengths:"):
            raw = stripped.removeprefix("Strengths:").strip()
            strengths = [item.strip() for item in raw.split(";") if item.strip()]
        elif stripped.startswith("Skill Gaps:"):
            raw = stripped.removeprefix("Skill Gaps:").strip()
            skill_gaps = [item.strip() for item in raw.split(";") if item.strip()]
    return strengths, skill_gaps


def build_ranked_items(
    screenings: list[ScreeningResult],
) -> list[RankedCandidateItem]:
    """Deduplicate by candidate (keeping latest result) and rank by total_score desc."""
    latest_by_candidate: dict[int, ScreeningResult] = {}
    ordered_by_recency = sorted(
        screenings,
        key=lambda item: (item.created_at, item.id),
        reverse=True,
    )
    for screening in ordered_by_recency:
        if screening.candidate_id not in latest_by_candidate:
            latest_by_candidate[screening.candidate_id] = screening

    ranked_results = sorted(
        latest_by_candidate.values(),
        key=lambda item: (item.total_score, item.created_at, item.id),
        reverse=True,
    )

    items: list[RankedCandidateItem] = []
    for rank_idx, screening in enumerate(ranked_results, start=1):
        strengths, skill_gaps = extract_strengths_and_gaps(screening.explanation)
        items.append(
            RankedCandidateItem(
                rank=rank_idx,
                screening_id=screening.id,
                candidate=CandidateSummary.model_validate(screening.candidate),
                technical_skills_score=screening.technical_skills_score,
                relevant_experience_score=screening.relevant_experience_score,
                education_score=screening.education_score,
                projects_score=screening.projects_score,
                certifications_score=screening.certifications_score,
                total_score=screening.total_score,
                human_review_status=screening.human_review_status,
                strengths=strengths,
                skill_gaps=skill_gaps,
                explanation=screening.explanation,
                created_at=screening.created_at,
            )
        )
    return items
