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
from app.models.screening import ScreeningResult
from app.routers.jobs import get_job_rankings
from app.routers.screenings import compare_candidates_for_job
from app.schemas.screening import ScreeningCompareRequest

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


class RankingAndCompareUnitTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = _make_memory_session()
        self.job = JobDescription(
            title="Python Engineer",
            description="Build FastAPI backend services.",
            required_skills=["Python", "FastAPI", "SQL"],
            responsibilities=["Build REST APIs"],
        )
        self.empty_job = JobDescription(
            title="Frontend Engineer",
            description="Build React UI.",
            required_skills=["React"],
            responsibilities=["Build UI"],
        )
        self.c1 = Candidate(
            full_name="Candidate One",
            email="one@example.com",
            skills=["Python"],
            original_filename="c1.pdf",
            extracted_text="Candidate One",
        )
        self.c2 = Candidate(
            full_name="Candidate Two",
            email="two@example.com",
            skills=["Python", "FastAPI", "SQL"],
            original_filename="c2.pdf",
            extracted_text="Candidate Two",
        )
        self.c3 = Candidate(
            full_name="Candidate Three",
            email="three@example.com",
            skills=["Java"],
            original_filename="c3.pdf",
            extracted_text="Candidate Three",
        )
        self.db.add_all([self.job, self.empty_job, self.c1, self.c2, self.c3])
        self.db.commit()
        for obj in (self.job, self.empty_job, self.c1, self.c2, self.c3):
            self.db.refresh(obj)

        self.s1_new = ScreeningResult(
            candidate_id=self.c1.id,
            job_description_id=self.job.id,
            technical_skills_score=70.0,
            relevant_experience_score=70.0,
            education_score=70.0,
            projects_score=70.0,
            certifications_score=70.0,
            total_score=70.0,
            explanation="Updated screening.\n\nStrengths: Python; SQL\n\nSkill Gaps: FastAPI",
        )
        self.s2 = ScreeningResult(
            candidate_id=self.c2.id,
            job_description_id=self.job.id,
            technical_skills_score=95.0,
            relevant_experience_score=90.0,
            education_score=85.0,
            projects_score=90.0,
            certifications_score=80.0,
            total_score=90.75,
            explanation="Strong overall match.\n\nStrengths: Python; FastAPI; SQL\n\nSkill Gaps: None",
        )
        self.db.add_all([self.s1_new, self.s2])
        self.db.commit()

    def tearDown(self) -> None:
        self.db.close()

    def test_job_rankings_orders_highest_first_and_deduplicates(self) -> None:
        res = get_job_rankings(self.job.id, db=self.db)
        self.assertEqual(res.job_id, self.job.id)
        self.assertEqual(res.total_candidates, 2)

        # Rank 1 should be c2 (90.75), Rank 2 should be c1's latest (70.0)
        self.assertEqual(res.rankings[0].rank, 1)
        self.assertEqual(res.rankings[0].candidate.id, self.c2.id)
        self.assertEqual(res.rankings[0].total_score, 90.75)
        self.assertEqual(res.rankings[0].strengths, ["Python", "FastAPI", "SQL"])
        self.assertEqual(res.rankings[0].human_review_status, "pending_review")

        self.assertEqual(res.rankings[1].rank, 2)
        self.assertEqual(res.rankings[1].candidate.id, self.c1.id)
        self.assertEqual(res.rankings[1].total_score, 70.0)
        self.assertEqual(res.rankings[1].skill_gaps, ["FastAPI"])

    def test_job_rankings_empty_for_unscreened_job_and_404_for_missing_job(self) -> None:
        res = get_job_rankings(self.empty_job.id, db=self.db)
        self.assertEqual(res.total_candidates, 0)
        self.assertEqual(res.rankings, [])

        with self.assertRaises(HTTPException) as ctx:
            get_job_rankings(9999, db=self.db)
        self.assertEqual(ctx.exception.status_code, 404)

    def test_compare_candidates_success(self) -> None:
        res = compare_candidates_for_job(
            ScreeningCompareRequest(
                job_description_id=self.job.id,
                candidate_ids=[self.c1.id, self.c2.id],
            ),
            db=self.db,
        )
        self.assertEqual(res.total_compared, 2)
        self.assertEqual(res.candidates[0].candidate.id, self.c2.id)
        self.assertEqual(res.candidates[1].candidate.id, self.c1.id)

    def test_compare_rejects_duplicates_and_missing_data(self) -> None:
        # Duplicate candidate IDs -> 400
        with self.assertRaises(HTTPException) as ctx_dup:
            compare_candidates_for_job(
                ScreeningCompareRequest(
                    job_description_id=self.job.id,
                    candidate_ids=[self.c1.id, self.c1.id],
                ),
                db=self.db,
            )
        self.assertEqual(ctx_dup.exception.status_code, 400)

        # Candidate exists (c3) but has no screening for self.job -> 404
        with self.assertRaises(HTTPException) as ctx_no_scr:
            compare_candidates_for_job(
                ScreeningCompareRequest(
                    job_description_id=self.job.id,
                    candidate_ids=[self.c1.id, self.c3.id],
                ),
                db=self.db,
            )
        self.assertEqual(ctx_no_scr.exception.status_code, 404)

        # Fewer than 2 candidates -> ValidationError
        with self.assertRaises(ValidationError):
            ScreeningCompareRequest(job_description_id=self.job.id, candidate_ids=[self.c1.id])


class RankingAndCompareHttpTests(unittest.TestCase):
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

    def test_ranking_and_compare_http_endpoints(self) -> None:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp_dir:
            temp_db = Path(tmp_dir) / "test_ranking.db"
            env = dict(os.environ)
            env["DATABASE_URL"] = f"sqlite:///{temp_db.as_posix()}"

            proc = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8014"],
                cwd=str(BACKEND_DIR),
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.STDOUT,
            )
            try:
                base_url = "http://127.0.0.1:8014"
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

                _, job = self._request(
                    "POST",
                    f"{base_url}/api/jobs",
                    {"title": "Backend Dev", "description": "Python APIs", "required_skills": ["Python"], "responsibilities": ["Code"]},
                    token=token,
                )
                _, c1 = self._request(
                    "POST",
                    f"{base_url}/api/candidates",
                    {"full_name": "Alpha", "skills": ["Python"], "original_filename": "a.pdf", "extracted_text": "Alpha"},
                    token=token,
                )
                _, c2 = self._request(
                    "POST",
                    f"{base_url}/api/candidates",
                    {"full_name": "Beta", "skills": ["Python"], "original_filename": "b.pdf", "extracted_text": "Beta"},
                    token=token,
                )
                self._request(
                    "POST",
                    f"{base_url}/api/screenings",
                    {
                        "candidate_id": c1["id"],
                        "job_description_id": job["id"],
                        "technical_skills_score": 60,
                        "relevant_experience_score": 60,
                        "education_score": 60,
                        "projects_score": 60,
                        "certifications_score": 60,
                        "explanation": "Moderate.\n\nStrengths: Python\n\nSkill Gaps: FastAPI",
                    },
                    token=token,
                )
                self._request(
                    "POST",
                    f"{base_url}/api/screenings",
                    {
                        "candidate_id": c2["id"],
                        "job_description_id": job["id"],
                        "technical_skills_score": 90,
                        "relevant_experience_score": 90,
                        "education_score": 90,
                        "projects_score": 90,
                        "certifications_score": 90,
                        "explanation": "Strong.\n\nStrengths: Python; FastAPI\n\nSkill Gaps: None",
                    },
                    token=token,
                )

                # GET /api/jobs/{job_id}/rankings -> 200, Beta first
                status_code, rankings = self._request("GET", f"{base_url}/api/jobs/{job['id']}/rankings", token=token)
                self.assertEqual(status_code, 200)
                self.assertEqual(rankings["total_candidates"], 2)
                self.assertEqual(rankings["rankings"][0]["candidate"]["full_name"], "Beta")

                # POST /api/screenings/compare -> 200, Beta first
                status_code, compared = self._request(
                    "POST",
                    f"{base_url}/api/screenings/compare",
                    {"job_description_id": job["id"], "candidate_ids": [c1["id"], c2["id"]]},
                    token=token,
                )
                self.assertEqual(status_code, 200)
                self.assertEqual(compared["total_compared"], 2)
                self.assertEqual(compared["candidates"][0]["candidate"]["full_name"], "Beta")

                # Duplicate candidate IDs -> 400
                status_code, _ = self._request(
                    "POST",
                    f"{base_url}/api/screenings/compare",
                    {"job_description_id": job["id"], "candidate_ids": [c1["id"], c1["id"]]},
                    token=token,
                )
                self.assertEqual(status_code, 400)

                # Fewer than 2 candidate IDs -> 422
                status_code, _ = self._request(
                    "POST",
                    f"{base_url}/api/screenings/compare",
                    {"job_description_id": job["id"], "candidate_ids": [c1["id"]]},
                    token=token,
                )
                self.assertEqual(status_code, 422)

                # Missing job -> 404
                status_code, _ = self._request("GET", f"{base_url}/api/jobs/9999/rankings", token=token)
                self.assertEqual(status_code, 404)
            finally:
                proc.terminate()
                proc.wait(timeout=5)


if __name__ == "__main__":
    unittest.main()
