import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models.candidate import Candidate
from app.models.job import JobDescription
from app.models.screening import ScreeningResult
from app.routers.screenings import match_candidate_to_job
from app.schemas.screening import ScreeningMatchRequest
from app.services.matching_service import (
    MatchingError,
    _build_matching_prompt,
    evaluate_candidate_job_match,
)


def _make_memory_session():
    """Create an isolated in-memory SQLite session with foreign keys enabled."""
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )

    @event.listens_for(engine, "connect")
    def _enable_fk(dbapi_connection, _record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)()


def _mock_match_json() -> str:
    return json.dumps(
        {
            "technical_skills_score": 90.0,       # * 0.40 = 36.0
            "relevant_experience_score": 80.0,  # * 0.25 = 20.0
            "education_score": 85.0,            # * 0.15 = 12.75
            "projects_score": 70.0,             # * 0.15 = 10.5
            "certifications_score": 100.0,      # * 0.05 =  5.0  => Total = 84.25
            "strengths": ["Strong Python and FastAPI experience", "AWS Developer certification"],
            "skill_gaps": ["No Kubernetes experience listed"],
            "explanation": "Candidate matches core backend requirements with relevant API experience.",
        }
    )


class MatchingServiceAndEndpointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = _make_memory_session()
        self.candidate = Candidate(
            full_name="Priya Nair",
            email="priya.nair@example.com",
            phone="+1-555-0100",
            skills=["Python", "FastAPI", "SQL"],
            education=[{"degree": "B.Tech CS", "institution": "Tech University"}],
            experience=[{"role": "Backend Engineer", "company": "DataCorp", "duration": "3 years"}],
            projects=[{"name": "API Gateway", "technologies": ["Python", "FastAPI"]}],
            certifications=[{"name": "AWS Developer", "issuer": "AWS", "year": "2024"}],
            original_filename="priya_nair.pdf",
            extracted_text="Priya Nair Python FastAPI",
        )
        self.job = JobDescription(
            title="Senior Python Backend Engineer",
            company_name="HireWise",
            description="Build scalable FastAPI services.",
            required_skills=["Python", "FastAPI", "Kubernetes"],
            required_experience="2+ years",
            required_education="Bachelor in CS",
            responsibilities=["Design REST APIs"],
        )
        self.db.add_all([self.candidate, self.job])
        self.db.commit()
        self.db.refresh(self.candidate)
        self.db.refresh(self.job)

    def tearDown(self) -> None:
        self.db.close()

    def test_prompt_excludes_personal_identifiers(self) -> None:
        prompt = _build_matching_prompt(self.candidate, self.job)
        self.assertNotIn("Priya Nair", prompt)
        self.assertNotIn("priya.nair@example.com", prompt)
        self.assertNotIn("+1-555-0100", prompt)
        self.assertIn("Python", prompt)
        self.assertIn("protected personal characteristics", prompt)

    @patch("app.services.matching_service.generate_structured_json")
    def test_evaluate_candidate_job_match_computes_weighted_score(self, mock_gemini) -> None:
        mock_gemini.return_value = _mock_match_json()
        result = evaluate_candidate_job_match(self.candidate, self.job)

        self.assertEqual(result.total_score, 84.25)
        self.assertEqual(len(result.strengths), 2)
        self.assertEqual(result.skill_gaps, ["No Kubernetes experience listed"])
        self.assertIn("Strengths:", result.explanation)
        self.assertIn("Skill Gaps:", result.explanation)

    @patch("app.services.matching_service.generate_structured_json")
    def test_match_endpoint_saves_pending_review_result(self, mock_gemini) -> None:
        mock_gemini.return_value = _mock_match_json()
        response = match_candidate_to_job(
            ScreeningMatchRequest(
                candidate_id=self.candidate.id,
                job_description_id=self.job.id,
            ),
            db=self.db,
        )

        self.assertEqual(response.screening.total_score, 84.25)
        self.assertEqual(response.screening.human_review_status, "pending_review")
        self.assertEqual(response.strengths, ["Strong Python and FastAPI experience", "AWS Developer certification"])
        self.assertEqual(response.skill_gaps, ["No Kubernetes experience listed"])
        self.assertEqual(self.db.query(ScreeningResult).count(), 1)

    def test_match_endpoint_missing_candidate_or_job_returns_404(self) -> None:
        with self.assertRaises(HTTPException) as ctx_cand:
            match_candidate_to_job(
                ScreeningMatchRequest(candidate_id=9999, job_description_id=self.job.id),
                db=self.db,
            )
        self.assertEqual(ctx_cand.exception.status_code, 404)

        with self.assertRaises(HTTPException) as ctx_job:
            match_candidate_to_job(
                ScreeningMatchRequest(candidate_id=self.candidate.id, job_description_id=9999),
                db=self.db,
            )
        self.assertEqual(ctx_job.exception.status_code, 404)

    @patch("app.services.matching_service.generate_structured_json")
    def test_match_endpoint_malformed_or_out_of_range_ai_returns_502(self, mock_gemini) -> None:
        mock_gemini.return_value = "{bad-json"
        with self.assertRaises(HTTPException) as ctx_bad_json:
            match_candidate_to_job(
                ScreeningMatchRequest(candidate_id=self.candidate.id, job_description_id=self.job.id),
                db=self.db,
            )
        self.assertEqual(ctx_bad_json.exception.status_code, 502)

        mock_gemini.return_value = json.dumps(
            {
                "technical_skills_score": 150.0,
                "relevant_experience_score": 80.0,
                "education_score": 80.0,
                "projects_score": 80.0,
                "certifications_score": 80.0,
                "explanation": "Out of range score.",
            }
        )
        with self.assertRaises(HTTPException) as ctx_range:
            match_candidate_to_job(
                ScreeningMatchRequest(candidate_id=self.candidate.id, job_description_id=self.job.id),
                db=self.db,
            )
        self.assertEqual(ctx_range.exception.status_code, 502)
        self.assertEqual(self.db.query(ScreeningResult).count(), 0)

    @patch("app.services.matching_service.generate_structured_json")
    def test_match_endpoint_api_failure_returns_503(self, mock_gemini) -> None:
        mock_gemini.side_effect = RuntimeError("GEMINI_API_KEY is not configured.")
        with self.assertRaises(HTTPException) as ctx:
            match_candidate_to_job(
                ScreeningMatchRequest(candidate_id=self.candidate.id, job_description_id=self.job.id),
                db=self.db,
            )
        self.assertEqual(ctx.exception.status_code, 503)
        self.assertEqual(self.db.query(ScreeningResult).count(), 0)


if __name__ == "__main__":
    unittest.main()
