import asyncio
import io
import json
import unittest
from unittest.mock import patch

from fastapi import HTTPException, UploadFile

from app.routers.resumes import analyze_resume
from app.services.file_storage import UPLOADS_DIR, delete_stored_file
from app.services.resume_analyzer import ResumeAnalysisError, analyze_resume_text
from tests.test_resume_extraction import _build_blank_pdf, _build_docx, _build_text_pdf


def _mock_valid_gemini_json() -> str:
    return json.dumps(
        {
            "full_name": "Elena Vance",
            "email": "elena.vance@example.com",
            "phone": "+1-555-0199",
            "skills": ["Python", "FastAPI", "SQLAlchemy"],
            "education": [
                {
                    "degree": "B.S. in Computer Science",
                    "institution": "State University",
                    "field_of_study": "Computer Science",
                    "graduation_year": "2021",
                }
            ],
            "experience": [
                {
                    "role": "Backend Engineer",
                    "company": "CloudScale",
                    "duration": "3 years",
                    "description": "Designed REST APIs in FastAPI.",
                }
            ],
            "projects": [
                {
                    "name": "Resume Screener",
                    "description": "Automated text extraction pipeline.",
                    "technologies": ["Python", "pypdf"],
                }
            ],
            "certifications": [
                {
                    "name": "Google Cloud Associate",
                    "issuer": "Google",
                    "year": "2024",
                }
            ],
        }
    )


class ResumeAnalysisUnitTests(unittest.TestCase):
    @patch("app.services.resume_analyzer.generate_structured_json")
    def test_analyze_resume_text_valid_json(self, mock_gemini) -> None:
        mock_gemini.return_value = _mock_valid_gemini_json()
        candidate = analyze_resume_text("Elena Vance resume text", "elena.pdf")

        self.assertEqual(candidate.full_name, "Elena Vance")
        self.assertEqual(candidate.email, "elena.vance@example.com")
        self.assertEqual(candidate.skills, ["Python", "FastAPI", "SQLAlchemy"])
        self.assertEqual(len(candidate.education), 1)
        self.assertEqual(len(candidate.experience), 1)
        self.assertEqual(len(candidate.projects), 1)
        self.assertEqual(len(candidate.certifications), 1)
        self.assertEqual(candidate.original_filename, "elena.pdf")
        mock_gemini.assert_called_once()

    @patch("app.services.resume_analyzer.generate_structured_json")
    def test_analyze_resume_text_normalizes_null_lists(self, mock_gemini) -> None:
        mock_gemini.return_value = json.dumps(
            {
                "full_name": "Jordan Lee",
                "email": None,
                "phone": None,
                "skills": None,
                "education": None,
                "experience": None,
                "projects": None,
                "certifications": None,
            }
        )
        candidate = analyze_resume_text("Jordan Lee", "jordan.pdf")
        self.assertEqual(candidate.full_name, "Jordan Lee")
        self.assertEqual(candidate.skills, [])
        self.assertEqual(candidate.education, [])

    @patch("app.services.resume_analyzer.generate_structured_json")
    def test_analyze_resume_text_malformed_json_raises(self, mock_gemini) -> None:
        mock_gemini.return_value = "{not valid json"
        with self.assertRaises(ResumeAnalysisError):
            analyze_resume_text("Some resume text", "bad.pdf")

    @patch("app.services.resume_analyzer.generate_structured_json")
    def test_analyze_resume_text_missing_full_name_raises(self, mock_gemini) -> None:
        mock_gemini.return_value = json.dumps({"full_name": "", "skills": ["Python"]})
        with self.assertRaises(ResumeAnalysisError):
            analyze_resume_text("Some resume text", "missing_name.pdf")


class ResumeAnalyzeEndpointTests(unittest.TestCase):
    @patch("app.services.resume_analyzer.generate_structured_json")
    def test_analyze_pdf_endpoint_success(self, mock_gemini) -> None:
        mock_gemini.return_value = _mock_valid_gemini_json()
        pdf_bytes = _build_text_pdf("Elena Vance - Backend Engineer")
        upload = UploadFile(filename="elena_resume.pdf", file=io.BytesIO(pdf_bytes))

        result = asyncio.run(analyze_resume(upload))
        stored_filename = result["stored_filename"]
        try:
            self.assertEqual(result["file_type"], "pdf")
            self.assertEqual(result["original_filename"], "elena_resume.pdf")
            self.assertIn("Elena Vance", result["extracted_text"])
            self.assertEqual(result["candidate"].full_name, "Elena Vance")
            self.assertTrue((UPLOADS_DIR / stored_filename).exists())
        finally:
            delete_stored_file(stored_filename)

    @patch("app.services.resume_analyzer.generate_structured_json")
    def test_analyze_docx_endpoint_success(self, mock_gemini) -> None:
        mock_gemini.return_value = _mock_valid_gemini_json()
        docx_bytes = _build_docx(["Elena Vance", "Backend Engineer"])
        upload = UploadFile(filename="elena_resume.docx", file=io.BytesIO(docx_bytes))

        result = asyncio.run(analyze_resume(upload))
        stored_filename = result["stored_filename"]
        try:
            self.assertEqual(result["file_type"], "docx")
            self.assertEqual(result["candidate"].email, "elena.vance@example.com")
            self.assertTrue((UPLOADS_DIR / stored_filename).exists())
        finally:
            delete_stored_file(stored_filename)

    def test_analyze_endpoint_rejects_invalid_and_scanned_resumes(self) -> None:
        for filename, content in (
            ("notes.txt", b"Plain text"),
            ("empty.pdf", b""),
            ("scanned.pdf", _build_blank_pdf()),
        ):
            upload = UploadFile(filename=filename, file=io.BytesIO(content))
            with self.assertRaises(HTTPException) as ctx:
                asyncio.run(analyze_resume(upload))
            self.assertEqual(ctx.exception.status_code, 400)

    @patch("app.services.resume_analyzer.generate_structured_json")
    def test_analyze_endpoint_returns_502_on_malformed_ai_response(self, mock_gemini) -> None:
        mock_gemini.return_value = "not-json"
        upload = UploadFile(
            filename="resume.pdf",
            file=io.BytesIO(_build_text_pdf("Valid PDF text")),
        )
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(analyze_resume(upload))
        self.assertEqual(ctx.exception.status_code, 502)

    @patch("app.services.resume_analyzer.generate_structured_json")
    def test_analyze_endpoint_returns_503_on_api_error(self, mock_gemini) -> None:
        mock_gemini.side_effect = RuntimeError("GEMINI_API_KEY is not configured.")
        upload = UploadFile(
            filename="resume.pdf",
            file=io.BytesIO(_build_text_pdf("Valid PDF text")),
        )
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(analyze_resume(upload))
        self.assertEqual(ctx.exception.status_code, 503)


if __name__ == "__main__":
    unittest.main()
