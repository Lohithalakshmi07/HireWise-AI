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

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models.candidate import Candidate
from app.models.job import JobDescription
from app.routers.screenings import (
    calculate_total_score,
    create_screening,
    delete_screening,
    get_screening,
    list_screenings,
    list_screenings_by_candidate,
    list_screenings_by_job,
    update_screening_review,
)
from app.schemas.screening import ScreeningResultCreate, ScreeningResultReviewUpdate

BACKEND_DIR = Path(__file__).resolve().parent.parent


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


class ScreeningUnitTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = _make_memory_session()
        self.candidate = Candidate(
            full_name="Alex Rivera",
            email="alex@example.com",
            skills=["Python", "FastAPI"],
            original_filename="alex_resume.pdf",
            extracted_text="Alex Rivera - Python Developer",
        )
        self.candidate_two = Candidate(
            full_name="Sam Patel",
            email="sam@example.com",
            skills=["Java"],
            original_filename="sam_resume.pdf",
            extracted_text="Sam Patel - Java Developer",
        )
        self.job = JobDescription(
            title="Backend Engineer",
            description="Build FastAPI APIs",
            required_skills=["Python", "FastAPI"],
            responsibilities=["Develop APIs"],
        )
        self.job_two = JobDescription(
            title="Data Analyst",
            description="Analyze datasets",
            required_skills=["SQL"],
            responsibilities=["Create reports"],
        )
        self.db.add_all([self.candidate, self.candidate_two, self.job, self.job_two])
        self.db.commit()
        self.db.refresh(self.candidate)
        self.db.refresh(self.candidate_two)
        self.db.refresh(self.job)
        self.db.refresh(self.job_two)

    def tearDown(self) -> None:
        self.db.close()

    def test_weighted_score_calculation(self) -> None:
        payload = ScreeningResultCreate(
            candidate_id=self.candidate.id,
            job_description_id=self.job.id,
            technical_skills_score=80.0,      # * 0.40 = 32.0
            relevant_experience_score=70.0, # * 0.25 = 17.5
            education_score=90.0,           # * 0.15 = 13.5
            projects_score=60.0,            # * 0.15 =  9.0
            certifications_score=100.0,     # * 0.05 =  5.0
            explanation="Strong technical skills and education.",
        )
        self.assertEqual(calculate_total_score(payload), 77.0)

    def test_create_list_filter_review_delete_screening(self) -> None:
        s1 = create_screening(
            ScreeningResultCreate(
                candidate_id=self.candidate.id,
                job_description_id=self.job.id,
                technical_skills_score=90.0,
                relevant_experience_score=80.0,
                education_score=85.0,
                projects_score=75.0,
                certifications_score=100.0,
                total_score=1.0,  # Should be ignored and recalculated (85.0)
                explanation="Strong match for Backend Engineer.",
            ),
            db=self.db,
        )
        self.assertEqual(s1.total_score, 85.0)
        self.assertEqual(s1.human_review_status, "pending_review")

        s2 = create_screening(
            ScreeningResultCreate(
                candidate_id=self.candidate_two.id,
                job_description_id=self.job_two.id,
                technical_skills_score=60.0,
                relevant_experience_score=60.0,
                education_score=60.0,
                projects_score=60.0,
                certifications_score=60.0,
                explanation="Moderate match for Data Analyst.",
            ),
            db=self.db,
        )
        self.assertEqual(s2.total_score, 60.0)

        self.assertEqual(len(list_screenings(db=self.db)), 2)
        self.assertEqual(get_screening(s1.id, db=self.db).id, s1.id)

        by_cand = list_screenings_by_candidate(self.candidate.id, db=self.db)
        self.assertEqual([r.id for r in by_cand], [s1.id])

        by_job = list_screenings_by_job(self.job_two.id, db=self.db)
        self.assertEqual([r.id for r in by_job], [s2.id])

        # Human review update preserves original scores and explanation
        reviewed = update_screening_review(
            s1.id,
            ScreeningResultReviewUpdate(human_review_status="shortlisted"),
            db=self.db,
        )
        self.assertEqual(reviewed.human_review_status, "shortlisted")
        self.assertEqual(reviewed.total_score, 85.0)
        self.assertEqual(reviewed.technical_skills_score, 90.0)
        self.assertEqual(reviewed.explanation, "Strong match for Backend Engineer.")

        delete_screening(s1.id, db=self.db)
        self.assertEqual(len(list_screenings(db=self.db)), 1)

    def test_missing_candidate_or_job_raises_404(self) -> None:
        with self.assertRaises(HTTPException) as ctx_cand:
            create_screening(
                ScreeningResultCreate(
                    candidate_id=9999,
                    job_description_id=self.job.id,
                    technical_skills_score=80.0,
                    relevant_experience_score=80.0,
                    education_score=80.0,
                    projects_score=80.0,
                    certifications_score=80.0,
                    explanation="Missing candidate test.",
                ),
                db=self.db,
            )
        self.assertEqual(ctx_cand.exception.status_code, 404)

        with self.assertRaises(HTTPException) as ctx_job:
            create_screening(
                ScreeningResultCreate(
                    candidate_id=self.candidate.id,
                    job_description_id=9999,
                    technical_skills_score=80.0,
                    relevant_experience_score=80.0,
                    education_score=80.0,
                    projects_score=80.0,
                    certifications_score=80.0,
                    explanation="Missing job test.",
                ),
                db=self.db,
            )
        self.assertEqual(ctx_job.exception.status_code, 404)

    def test_scores_outside_0_to_100_fail_validation(self) -> None:
        with self.assertRaises(ValidationError):
            ScreeningResultCreate(
                candidate_id=self.candidate.id,
                job_description_id=self.job.id,
                technical_skills_score=105.0,
                relevant_experience_score=80.0,
                education_score=80.0,
                projects_score=80.0,
                certifications_score=80.0,
                explanation="Score over 100.",
            )

        with self.assertRaises(ValidationError):
            ScreeningResultCreate(
                candidate_id=self.candidate.id,
                job_description_id=self.job.id,
                technical_skills_score=80.0,
                relevant_experience_score=-5.0,
                education_score=80.0,
                projects_score=80.0,
                certifications_score=80.0,
                explanation="Negative score.",
            )


class ScreeningHttpTests(unittest.TestCase):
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

    def test_screening_http_endpoints_and_status_codes(self) -> None:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp_dir:
            temp_db = Path(tmp_dir) / "test_screenings.db"
            env = dict(os.environ)
            env["DATABASE_URL"] = f"sqlite:///{temp_db.as_posix()}"

            proc = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8012"],
                cwd=str(BACKEND_DIR),
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.STDOUT,
            )
            try:
                base_url = "http://127.0.0.1:8012"
                for _ in range(30):
                    try:
                        status_code, _ = self._request("GET", f"{base_url}/api/health")
                        if status_code == 200:
                            break
                    except Exception:
                        time.sleep(0.3)
                else:
                    raise RuntimeError("Test server did not start in time")

                status_code, auth_res = self._request(
                    "POST",
                    f"{base_url}/api/auth/register",
                    {
                        "full_name": "Test Recruiter",
                        "email": "recruiter@example.com",
                        "password": "Password123!",
                    },
                )
                self.assertEqual(status_code, 201)
                token = auth_res["access_token"]

                # Seed candidate and job via their APIs
                _, cand = self._request(
                    "POST",
                    f"{base_url}/api/candidates",
                    {
                        "full_name": "Alex Rivera",
                        "skills": ["Python"],
                        "original_filename": "alex.pdf",
                        "extracted_text": "Alex Rivera Python",
                    },
                    token=token,
                )
                _, job = self._request(
                    "POST",
                    f"{base_url}/api/jobs",
                    {
                        "title": "Python Engineer",
                        "description": "Build APIs",
                        "required_skills": ["Python"],
                        "responsibilities": ["Code"],
                    },
                    token=token,
                )

                # 1. Invalid score (>100) -> 422
                status_code, _ = self._request(
                    "POST",
                    f"{base_url}/api/screenings",
                    {
                        "candidate_id": cand["id"],
                        "job_description_id": job["id"],
                        "technical_skills_score": 120,
                        "relevant_experience_score": 80,
                        "education_score": 80,
                        "projects_score": 80,
                        "certifications_score": 80,
                        "explanation": "Invalid score",
                    },
                    token=token,
                )
                self.assertEqual(status_code, 422)

                # 2. Missing candidate -> 404
                status_code, _ = self._request(
                    "POST",
                    f"{base_url}/api/screenings",
                    {
                        "candidate_id": 9999,
                        "job_description_id": job["id"],
                        "technical_skills_score": 80,
                        "relevant_experience_score": 80,
                        "education_score": 80,
                        "projects_score": 80,
                        "certifications_score": 80,
                        "explanation": "Missing candidate",
                    },
                    token=token,
                )
                self.assertEqual(status_code, 404)

                # 3. Create screening -> 201 with calculated total_score
                status_code, created = self._request(
                    "POST",
                    f"{base_url}/api/screenings",
                    {
                        "candidate_id": cand["id"],
                        "job_description_id": job["id"],
                        "technical_skills_score": 80,
                        "relevant_experience_score": 70,
                        "education_score": 90,
                        "projects_score": 60,
                        "certifications_score": 100,
                        "explanation": "Weighted calculation test.",
                    },
                    token=token,
                )
                self.assertEqual(status_code, 201)
                self.assertEqual(created["total_score"], 77.0)
                screening_id = created["id"]

                # 4. List all, get by ID, filter by candidate & job -> 200
                status_code, all_items = self._request("GET", f"{base_url}/api/screenings", token=token)
                self.assertEqual(status_code, 200)
                self.assertEqual(len(all_items), 1)

                status_code, one_item = self._request("GET", f"{base_url}/api/screenings/{screening_id}", token=token)
                self.assertEqual(status_code, 200)
                self.assertEqual(one_item["id"], screening_id)

                status_code, by_cand = self._request(
                    "GET", f"{base_url}/api/screenings/candidate/{cand['id']}", token=token
                )
                self.assertEqual(status_code, 200)
                self.assertEqual(len(by_cand), 1)

                status_code, by_job = self._request("GET", f"{base_url}/api/screenings/job/{job['id']}", token=token)
                self.assertEqual(status_code, 200)
                self.assertEqual(len(by_job), 1)

                # 5. Update review status -> 200, preserves score & explanation
                status_code, reviewed = self._request(
                    "PATCH",
                    f"{base_url}/api/screenings/{screening_id}/review",
                    {"human_review_status": "shortlisted"},
                    token=token,
                )
                self.assertEqual(status_code, 200)
                self.assertEqual(reviewed["human_review_status"], "shortlisted")
                self.assertEqual(reviewed["total_score"], 77.0)
                self.assertEqual(reviewed["explanation"], "Weighted calculation test.")

                # 6. Delete screening -> 204
                status_code, body = self._request("DELETE", f"{base_url}/api/screenings/{screening_id}", token=token)
                self.assertEqual(status_code, 204)
                self.assertIsNone(body)

                # 7. Deleted screening -> 404
                status_code, _ = self._request("GET", f"{base_url}/api/screenings/{screening_id}", token=token)
                self.assertEqual(status_code, 404)
            finally:
                proc.terminate()
                proc.wait(timeout=5)


if __name__ == "__main__":
    unittest.main()
