import io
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

from docx import Document

BACKEND_DIR = Path(__file__).resolve().parent.parent


def _build_sample_docx_bytes(text: str) -> bytes:
    doc = Document()
    doc.add_paragraph(text)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


def _multipart_form_data(
    field_name: str, filename: str, content_type: str, data: bytes
) -> tuple[bytes, str]:
    boundary = "----HireWiseTestBoundary12345"
    body = (
        f"--{boundary}\r\n"
        f'Content-Disposition: form-data; name="{field_name}"; filename="{filename}"\r\n'
        f"Content-Type: {content_type}\r\n\r\n"
    ).encode("utf-8") + data + f"\r\n--{boundary}--\r\n".encode("utf-8")
    return body, f"multipart/form-data; boundary={boundary}"


class CandidatePortalHttpTests(unittest.TestCase):
    @staticmethod
    def _request(
        method: str,
        url: str,
        body: dict | bytes | None = None,
        token: str | None = None,
        content_type: str = "application/json",
    ) -> tuple[int, dict | list | None]:
        if isinstance(body, dict):
            data = json.dumps(body).encode("utf-8")
        else:
            data = body
        headers: dict[str, str] = {}
        if data is not None:
            headers["Content-Type"] = content_type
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

    def test_candidate_portal_auth_isolation_and_resume_upload(self) -> None:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp_dir:
            temp_db = Path(tmp_dir) / "test_candidate_portal.db"
            env = dict(os.environ)
            env["DATABASE_URL"] = f"sqlite:///{temp_db.as_posix()}"
            env["GEMINI_API_KEY"] = ""

            proc = subprocess.Popen(
                [
                    sys.executable,
                    "-m",
                    "uvicorn",
                    "app.main:app",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "8016",
                ],
                cwd=str(BACKEND_DIR),
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.STDOUT,
            )
            try:
                base_url = "http://127.0.0.1:8016"
                for _ in range(30):
                    try:
                        status_code, _ = self._request("GET", f"{base_url}/api/health")
                        if status_code == 200:
                            break
                    except Exception:
                        time.sleep(0.3)
                else:
                    raise RuntimeError("Test server did not start in time")

                # 1. Register & login a recruiter (unchanged flow)
                code, rec_reg = self._request(
                    "POST",
                    f"{base_url}/api/auth/register",
                    {
                        "full_name": "Recruiter Admin",
                        "email": "recruiter@hirewise.com",
                        "password": "RecruiterPassword123!",
                    },
                )
                self.assertEqual(code, 201)
                self.assertEqual(rec_reg["user"]["role"], "recruiter")
                recruiter_token = rec_reg["access_token"]

                # 2. Register & login a candidate
                code, cand_reg = self._request(
                    "POST",
                    f"{base_url}/api/auth/candidate/register",
                    {
                        "full_name": "Asha Nair",
                        "email": "asha.nair@example.com",
                        "password": "CandidatePassword123!",
                    },
                )
                self.assertEqual(code, 201)
                self.assertEqual(cand_reg["user"]["role"], "candidate")

                code, cand_login = self._request(
                    "POST",
                    f"{base_url}/api/auth/candidate/login",
                    {
                        "email": "asha.nair@example.com",
                        "password": "CandidatePassword123!",
                    },
                )
                self.assertEqual(code, 200)
                candidate_token = cand_login["access_token"]

                # 3. Candidate cannot sign in via recruiter login or access recruiter endpoints
                code, _ = self._request(
                    "POST",
                    f"{base_url}/api/auth/login",
                    {
                        "email": "asha.nair@example.com",
                        "password": "CandidatePassword123!",
                    },
                )
                self.assertEqual(code, 401)

                for path in (
                    "/api/candidates",
                    "/api/jobs",
                    "/api/screenings",
                    "/api/dashboard/summary",
                ):
                    code, _ = self._request(
                        "GET", f"{base_url}{path}", token=candidate_token
                    )
                    self.assertEqual(code, 403)

                # 4. Recruiter cannot access candidate-only portal endpoints
                code, _ = self._request(
                    "GET", f"{base_url}/api/candidate-portal/me", token=recruiter_token
                )
                self.assertEqual(code, 403)

                # 5. Candidate uploads resume via candidate portal
                docx_bytes = _build_sample_docx_bytes(
                    "Asha Nair - Software Engineer - Python, FastAPI, React"
                )
                multipart_body, content_type = _multipart_form_data(
                    "file",
                    "asha_nair_resume.docx",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    docx_bytes,
                )
                code, upload_res = self._request(
                    "POST",
                    f"{base_url}/api/candidate-portal/upload-resume",
                    body=multipart_body,
                    token=candidate_token,
                    content_type=content_type,
                )
                self.assertEqual(code, 201)
                self.assertEqual(upload_res["original_filename"], "asha_nair_resume.docx")

                # 6. Candidate sees their own upload status
                code, my_status = self._request(
                    "GET", f"{base_url}/api/candidate-portal/me", token=candidate_token
                )
                self.assertEqual(code, 200)
                self.assertTrue(my_status["has_resume"])
                self.assertEqual(my_status["email"], "asha.nair@example.com")

                # 7. Recruiter sees the submitted candidate in /api/candidates
                code, candidates_list = self._request(
                    "GET", f"{base_url}/api/candidates", token=recruiter_token
                )
                self.assertEqual(code, 200)
                self.assertEqual(len(candidates_list), 1)
                self.assertEqual(candidates_list[0]["full_name"], "Asha Nair")
                self.assertEqual(
                    candidates_list[0]["original_filename"], "asha_nair_resume.docx"
                )
            finally:
                proc.terminate()
                proc.wait(timeout=5)


if __name__ == "__main__":
    unittest.main()
