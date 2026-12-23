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
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base
from app.models.candidate import Candidate
from app.models.job import JobDescription
from app.models.screening import ScreeningResult
from app.routers.candidates import (
    create_candidate,
    delete_candidate,
    get_candidate,
    list_candidates,
    update_candidate,
)
from app.schemas.candidate import CandidateCreate, CandidateUpdate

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


def _sample_candidate_payload() -> dict:
    return {
        "full_name": "Priya Sharma",
        "email": "priya.sharma@example.com",
        "phone": "+1-555-0142",
        "skills": ["Python", "FastAPI", "SQL"],
        "education": [
            {
                "degree": "B.Tech in Computer Science",
                "institution": "ABC Institute of Technology",
                "field_of_study": "Computer Science",
                "graduation_year": "2022",
            }
        ],
        "experience": [
            {
                "role": "Backend Developer",
                "company": "TechNova",
                "duration": "2 years",
                "description": "Built REST APIs with FastAPI and PostgreSQL.",
            }
        ],
        "projects": [
            {
                "name": "Resume Parser",
                "description": "Extracts text from PDF and DOCX resumes.",
                "technologies": ["Python", "pypdf"],
            }
        ],
        "certifications": [
            {
                "name": "AWS Certified Developer",
                "issuer": "Amazon Web Services",
                "year": "2024",
            }
        ],
        "original_filename": "priya_sharma_resume.pdf",
        "extracted_text": "Priya Sharma\nBackend Developer\nPython, FastAPI, SQL",
    }


class CandidateUnitTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = _make_memory_session()

    def tearDown(self) -> None:
        self.db.close()

    def test_create_list_get_update_delete_candidate(self) -> None:
        payload = CandidateCreate(**_sample_candidate_payload())
        created = create_candidate(payload, db=self.db)
        self.assertIsNotNone(created.id)
        self.assertEqual(created.full_name, "Priya Sharma")
        self.assertEqual(created.skills, ["Python", "FastAPI", "SQL"])

        listed = list_candidates(db=self.db)
        self.assertEqual(len(listed), 1)
        self.assertEqual(listed[0].id, created.id)

        fetched = get_candidate(created.id, db=self.db)
        self.assertEqual(fetched.email, "priya.sharma@example.com")

        updated = update_candidate(
            created.id,
            CandidateUpdate(full_name="Priya S.", skills=["Python", "FastAPI", "Docker"]),
            db=self.db,
        )
        self.assertEqual(updated.full_name, "Priya S.")
        self.assertEqual(updated.skills, ["Python", "FastAPI", "Docker"])
        # Unchanged fields remain intact
        self.assertEqual(updated.email, "priya.sharma@example.com")

        delete_candidate(created.id, db=self.db)
        self.assertEqual(list_candidates(db=self.db), [])

    def test_invalid_candidate_id_raises_404(self) -> None:
        for fn in (
            lambda: get_candidate(9999, db=self.db),
            lambda: update_candidate(9999, CandidateUpdate(full_name="Nobody"), db=self.db),
            lambda: delete_candidate(9999, db=self.db),
        ):
            with self.assertRaises(HTTPException) as ctx:
                fn()
            self.assertEqual(ctx.exception.status_code, 404)

    def test_delete_candidate_cascades_to_screening_results(self) -> None:
        candidate = create_candidate(CandidateCreate(**_sample_candidate_payload()), db=self.db)
        job = JobDescription(
            title="Python Developer",
            description="Build backend services",
            required_skills=["Python"],
            responsibilities=["Write APIs"],
        )
        self.db.add(job)
        self.db.commit()
        self.db.refresh(job)

        screening = ScreeningResult(
            candidate_id=candidate.id,
            job_description_id=job.id,
            technical_skills_score=85.0,
            relevant_experience_score=80.0,
            education_score=90.0,
            projects_score=80.0,
            certifications_score=75.0,
            total_score=83.0,
            explanation="Strong Python and FastAPI background.",
        )
        self.db.add(screening)
        self.db.commit()

        delete_candidate(candidate.id, db=self.db)
        self.assertIsNone(self.db.get(Candidate, candidate.id))
        self.assertEqual(self.db.query(ScreeningResult).count(), 0)


class CandidateHttpTests(unittest.TestCase):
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

    def test_candidate_http_endpoints_and_status_codes(self) -> None:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp_dir:
            temp_db = Path(tmp_dir) / "test_candidates.db"
            env = dict(os.environ)
            env["DATABASE_URL"] = f"sqlite:///{temp_db.as_posix()}"

            proc = subprocess.Popen(
                [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8011"],
                cwd=str(BACKEND_DIR),
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.STDOUT,
            )
            try:
                base_url = "http://127.0.0.1:8011"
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

                # 1. Invalid payload -> 422
                status_code, _ = self._request("POST", f"{base_url}/api/candidates", {"full_name": ""}, token=token)
                self.assertEqual(status_code, 422)

                # 2. Create candidate -> 201
                status_code, created = self._request(
                    "POST", f"{base_url}/api/candidates", _sample_candidate_payload(), token=token
                )
                self.assertEqual(status_code, 201)
                candidate_id = created["id"]

                # 3. List candidates -> 200
                status_code, listed = self._request("GET", f"{base_url}/api/candidates", token=token)
                self.assertEqual(status_code, 200)
                self.assertEqual(len(listed), 1)
                self.assertEqual(listed[0]["id"], candidate_id)

                # 4. Get single candidate -> 200
                status_code, fetched = self._request("GET", f"{base_url}/api/candidates/{candidate_id}", token=token)
                self.assertEqual(status_code, 200)
                self.assertEqual(fetched["full_name"], "Priya Sharma")

                # 5. Update candidate -> 200
                status_code, updated = self._request(
                    "PUT",
                    f"{base_url}/api/candidates/{candidate_id}",
                    {"phone": "+1-555-9999"},
                    token=token,
                )
                self.assertEqual(status_code, 200)
                self.assertEqual(updated["phone"], "+1-555-9999")

                # 6. Delete candidate -> 204
                status_code, deleted_body = self._request(
                    "DELETE", f"{base_url}/api/candidates/{candidate_id}", token=token
                )
                self.assertEqual(status_code, 204)
                self.assertIsNone(deleted_body)

                # 7. Non-existent candidate -> 404
                for method in ("GET", "PUT", "DELETE"):
                    body = {"full_name": "Updated"} if method == "PUT" else None
                    status_code, _ = self._request(
                        method, f"{base_url}/api/candidates/{candidate_id}", body, token=token
                    )
                    self.assertEqual(status_code, 404)
            finally:
                proc.terminate()
                proc.wait(timeout=5)


if __name__ == "__main__":
    unittest.main()
