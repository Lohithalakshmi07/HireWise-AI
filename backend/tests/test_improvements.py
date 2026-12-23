import json
import os
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models.candidate import Candidate
from app.models.job import JobDescription
from app.routers.candidates import create_candidate
from app.routers.dashboard import get_dashboard_summary
from app.routers.resumes import _check_duplicate_resume_hash
from app.routers.screenings import match_candidate_to_job
from app.schemas.candidate import CandidateCreate
from app.schemas.screening import ScreeningMatchRequest, get_match_tier
from app.services.file_storage import compute_file_hash

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _make_memory_session():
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


class HireWiseImprovementsUnitTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = _make_memory_session()

    def tearDown(self) -> None:
        self.db.close()

    def test_duplicate_email_normalized_and_multiple_jobs_allowed(self) -> None:
        c1 = create_candidate(
            CandidateCreate(
                full_name="Priya Sharma",
                email="  Priya.Sharma@Example.COM ",
                skills=["Python"],
                original_filename="priya1.pdf",
                resume_hash=compute_file_hash(b"resume-1"),
                extracted_text="Priya Sharma Python",
            ),
            db=self.db,
        )
        self.assertEqual(c1.normalized_email, "priya.sharma@example.com")

        # Duplicate normalized email -> 409 Conflict
        with self.assertRaises(HTTPException) as ctx:
            create_candidate(
                CandidateCreate(
                    full_name="Priya Duplicate",
                    email="priya.sharma@example.com",
                    skills=["Python"],
                    original_filename="priya2.pdf",
                    resume_hash=compute_file_hash(b"resume-2"),
                    extracted_text="Priya Duplicate",
                ),
                db=self.db,
            )
        self.assertEqual(ctx.exception.status_code, 409)

        # Duplicate resume hash -> 409 Conflict
        with self.assertRaises(HTTPException) as hash_ctx:
            _check_duplicate_resume_hash(compute_file_hash(b"resume-1"), self.db)
        self.assertEqual(hash_ctx.exception.status_code, 409)

        # Same candidate can apply/be screened for multiple different jobs
        job1 = JobDescription(
            title="Backend Engineer",
            description="Python APIs",
            required_skills=["Python"],
            responsibilities=["Build APIs"],
        )
        job2 = JobDescription(
            title="Data Engineer",
            description="Data Pipelines",
            required_skills=["SQL"],
            responsibilities=["Build ETL"],
        )
        self.db.add_all([job1, job2])
        self.db.commit()
        self.db.refresh(job1)
        self.db.refresh(job2)

        with patch(
            "app.services.matching_service.generate_structured_json",
            return_value=json.dumps(
                {
                    "technical_skills_score": 80,
                    "relevant_experience_score": 80,
                    "education_score": 80,
                    "projects_score": 80,
                    "certifications_score": 80,
                    "strengths": ["Python"],
                    "skill_gaps": [],
                    "explanation": "Strong fit.",
                }
            ),
        ):
            r1 = match_candidate_to_job(
                ScreeningMatchRequest(candidate_id=c1.id, job_description_id=job1.id),
                db=self.db,
            )
            r2 = match_candidate_to_job(
                ScreeningMatchRequest(candidate_id=c1.id, job_description_id=job2.id),
                db=self.db,
            )
            self.assertEqual(r1.match_tier, "strong")
            self.assertEqual(r2.screening.human_review_status, "pending_review")

    @patch("app.services.matching_service.generate_structured_json")
    def test_duplicate_screening_prevented_and_rerun_updates_in_place(self, mock_gemini) -> None:
        cand = create_candidate(
            CandidateCreate(
                full_name="Jordan Lee",
                email="jordan@example.com",
                skills=["Python"],
                original_filename="jordan.pdf",
                extracted_text="Jordan Lee",
            ),
            db=self.db,
        )
        job = JobDescription(
            title="ML Engineer",
            description="Build ML models",
            required_skills=["Python"],
            responsibilities=["Train models"],
        )
        self.db.add(job)
        self.db.commit()
        self.db.refresh(job)

        # Low score (<50%) must still remain pending_review (never auto-rejected)
        mock_gemini.return_value = json.dumps(
            {
                "technical_skills_score": 30,
                "relevant_experience_score": 30,
                "education_score": 30,
                "projects_score": 30,
                "certifications_score": 30,
                "strengths": ["Basic Python"],
                "skill_gaps": ["ML experience"],
                "explanation": "Low match; human review required.",
            }
        )
        first = match_candidate_to_job(
            ScreeningMatchRequest(candidate_id=cand.id, job_description_id=job.id),
            db=self.db,
        )
        self.assertEqual(first.match_tier, "low")
        self.assertEqual(first.screening.human_review_status, "pending_review")
        self.assertFalse(first.is_rerun)

        # Accidental duplicate without rerun=True -> 409 Conflict
        with self.assertRaises(HTTPException) as ctx:
            match_candidate_to_job(
                ScreeningMatchRequest(candidate_id=cand.id, job_description_id=job.id),
                db=self.db,
            )
        self.assertEqual(ctx.exception.status_code, 409)

        # Explicit rerun=True updates existing screening in place
        mock_gemini.return_value = json.dumps(
            {
                "technical_skills_score": 65,
                "relevant_experience_score": 60,
                "education_score": 60,
                "projects_score": 60,
                "certifications_score": 60,
                "strengths": ["Python", "Projects"],
                "skill_gaps": ["PyTorch"],
                "explanation": "Moderate match after updated evaluation.",
            }
        )
        rerun = match_candidate_to_job(
            ScreeningMatchRequest(
                candidate_id=cand.id,
                job_description_id=job.id,
                rerun=True,
            ),
            db=self.db,
        )
        self.assertTrue(rerun.is_rerun)
        self.assertEqual(rerun.screening.id, first.screening.id)
        self.assertEqual(rerun.match_tier, "moderate")
        self.assertEqual(rerun.screening.human_review_status, "pending_review")

    def test_match_tier_thresholds_and_empty_dashboard(self) -> None:
        self.assertEqual(get_match_tier(75.0), "strong")
        self.assertEqual(get_match_tier(74.9), "moderate")
        self.assertEqual(get_match_tier(50.0), "moderate")
        self.assertEqual(get_match_tier(49.9), "low")

        summary = get_dashboard_summary(db=self.db)
        self.assertEqual(summary.active_jobs_count, 0)
        self.assertEqual(summary.total_candidates_count, 0)
        self.assertEqual(summary.total_screenings_count, 0)
        self.assertEqual(summary.pending_reviews_count, 0)
        self.assertIsNone(summary.average_match_score)
        self.assertEqual(summary.ranking_overview, [])
        self.assertEqual(summary.recent_candidates, [])


class AuthAndProtectedEndpointsHttpTests(unittest.TestCase):
    @staticmethod
    def _request(
        method: str,
        url: str,
        body: dict | None = None,
        token: str | None = None,
    ) -> tuple[int, dict | list | None]:
        data = json.dumps(body).encode("utf-8") if body is not None else None
        headers = {"Content-Type": "application/json"} if body is not None else {}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                raw = resp.read().decode("utf-8")
                return resp.status, (json.loads(raw) if raw else None)
        except urllib.error.HTTPError as exc:
            raw = exc.read().decode("utf-8")
            return exc.code, (json.loads(raw) if raw else None)

    def test_auth_protection_and_dashboard_summary(self) -> None:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp_dir:
            temp_db = Path(tmp_dir) / "test_auth.db"
            env = dict(os.environ)
            env["DATABASE_URL"] = f"sqlite:///{temp_db.as_posix()}"

            proc = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8015"],
                cwd=str(BACKEND_DIR),
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.STDOUT,
            )
            try:
                base_url = "http://127.0.0.1:8015"
                for _ in range(30):
                    try:
                        status_code, _ = self._request("GET", f"{base_url}/api/health")
                        if status_code == 200:
                            break
                    except Exception:
                        time.sleep(0.3)
                else:
                    raise RuntimeError("Test server did not start in time")

                # Unauthenticated requests to protected endpoints -> 401
                for path in (
                    "/api/candidates",
                    "/api/jobs",
                    "/api/screenings",
                    "/api/dashboard/summary",
                ):
                    code, _ = self._request("GET", f"{base_url}{path}")
                    self.assertEqual(code, 401)

                # Register & login
                code, reg = self._request(
                    "POST",
                    f"{base_url}/api/auth/register",
                    {
                        "full_name": "Recruiter One",
                        "email": "Recruiter.One@Company.com",
                        "password": "StrongPassword123!",
                    },
                )
                self.assertEqual(code, 201)
                self.assertEqual(reg["user"]["email"], "recruiter.one@company.com")
                token = reg["access_token"]

                # Login with wrong password -> 401
                code, _ = self._request(
                    "POST",
                    f"{base_url}/api/auth/login",
                    {"email": "recruiter.one@company.com", "password": "wrong"},
                )
                self.assertEqual(code, 401)

                # Authenticated /api/auth/me -> 200
                code, me = self._request("GET", f"{base_url}/api/auth/me", token=token)
                self.assertEqual(code, 200)
                self.assertEqual(me["full_name"], "Recruiter One")

                # Authenticated empty dashboard summary -> 200 with zeros
                code, summary = self._request(
                    "GET", f"{base_url}/api/dashboard/summary", token=token
                )
                self.assertEqual(code, 200)
                self.assertEqual(summary["active_jobs_count"], 0)
                self.assertEqual(summary["total_candidates_count"], 0)
            finally:
                proc.terminate()
                proc.wait(timeout=5)


if __name__ == "__main__":
    unittest.main()
