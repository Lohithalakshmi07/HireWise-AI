import asyncio
import io
import json
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from fastapi import HTTPException, UploadFile
from google.genai import errors as genai_errors

from app.routers.resumes import analyze_resume
from app.services import gemini_service
from app.services.resume_analyzer import ParsedResumeData
from tests.test_resume_extraction import _build_text_pdf


def _make_api_error(code: int, message: str, status_text: str) -> genai_errors.APIError:
    return genai_errors.APIError(
        code,
        {"error": {"code": code, "message": message, "status": status_text}},
    )


class GeminiRetryTests(unittest.TestCase):
    @patch("app.services.gemini_service.time.sleep")
    @patch("app.services.gemini_service.get_gemini_client")
    def test_retries_503_with_exponential_backoff_and_succeeds(
        self, mock_get_client, mock_sleep
    ) -> None:
        mock_client = MagicMock()
        mock_get_client.return_value = mock_client

        valid_json = json.dumps({"full_name": "Alex Rivera", "skills": ["Python"]})
        mock_client.models.generate_content.side_effect = [
            _make_api_error(503, "Service unavailable", "UNAVAILABLE"),
            _make_api_error(503, "Service unavailable", "UNAVAILABLE"),
            SimpleNamespace(text=valid_json),
        ]

        result = gemini_service.generate_structured_json(
            "Analyze resume", response_schema=ParsedResumeData
        )
        self.assertEqual(result, valid_json)
        self.assertEqual(mock_client.models.generate_content.call_count, 3)
        self.assertEqual(
            [call.args[0] for call in mock_sleep.call_args_list],
            [1.0, 2.0],
        )

    @patch("app.services.gemini_service.time.sleep")
    @patch("app.services.gemini_service.get_gemini_client")
    def test_retries_429_and_succeeds(self, mock_get_client, mock_sleep) -> None:
        mock_client = MagicMock()
        mock_get_client.return_value = mock_client
        mock_client.models.generate_content.side_effect = [
            _make_api_error(429, "Rate limit exceeded", "RESOURCE_EXHAUSTED"),
            SimpleNamespace(text="OK"),
        ]

        reply = gemini_service.generate_text("Reply OK")
        self.assertEqual(reply, "OK")
        self.assertEqual(mock_client.models.generate_content.call_count, 2)
        mock_sleep.assert_called_once_with(1.0)

    @patch("app.services.gemini_service.time.sleep")
    @patch("app.services.gemini_service.get_gemini_client")
    def test_stops_after_max_2_retries_on_persistent_503(
        self, mock_get_client, mock_sleep
    ) -> None:
        mock_client = MagicMock()
        mock_get_client.return_value = mock_client
        err = _make_api_error(503, "Model overloaded", "UNAVAILABLE")
        mock_client.models.generate_content.side_effect = [err, err, err]

        with self.assertRaises(genai_errors.APIError) as ctx:
            gemini_service.generate_structured_json(
                "Analyze resume", response_schema=ParsedResumeData
            )

        self.assertEqual(ctx.exception.code, 503)
        self.assertEqual(mock_client.models.generate_content.call_count, 3)
        self.assertEqual(mock_sleep.call_count, 2)

    @patch("app.services.gemini_service.time.sleep")
    @patch("app.services.gemini_service.get_gemini_client")
    def test_non_retryable_400_fails_immediately(
        self, mock_get_client, mock_sleep
    ) -> None:
        mock_client = MagicMock()
        mock_get_client.return_value = mock_client
        mock_client.models.generate_content.side_effect = _make_api_error(
            400, "Invalid request", "INVALID_ARGUMENT"
        )

        with self.assertRaises(genai_errors.APIError) as ctx:
            gemini_service.generate_text("Bad prompt")

        self.assertEqual(ctx.exception.code, 400)
        self.assertEqual(mock_client.models.generate_content.call_count, 1)
        mock_sleep.assert_not_called()

    def test_format_gemini_error_is_user_friendly_and_redacts_key(self) -> None:
        err_503 = _make_api_error(503, "Service unavailable", "UNAVAILABLE")
        self.assertEqual(
            gemini_service.format_gemini_error(err_503),
            "Gemini AI is temporarily unavailable (503). Please try again in a few moments.",
        )

        err_429 = _make_api_error(429, "Quota exceeded", "RESOURCE_EXHAUSTED")
        self.assertEqual(
            gemini_service.format_gemini_error(err_429),
            "Gemini AI rate limit reached (429). Please wait a moment and try again.",
        )

        with patch.object(gemini_service, "GEMINI_API_KEY", "secret-test-key"):
            leaked = RuntimeError("Failed using key secret-test-key")
            formatted = gemini_service.format_gemini_error(leaked)
            self.assertNotIn("secret-test-key", formatted)
            self.assertIn("[REDACTED]", formatted)

    @patch("app.services.gemini_service.time.sleep")
    @patch("app.services.gemini_service.get_gemini_client")
    def test_analyze_endpoint_returns_friendly_503_after_retries(
        self, mock_get_client, mock_sleep
    ) -> None:
        mock_client = MagicMock()
        mock_get_client.return_value = mock_client
        err = _make_api_error(503, "Service unavailable", "UNAVAILABLE")
        mock_client.models.generate_content.side_effect = [err, err, err]

        upload = UploadFile(
            filename="resume.pdf",
            file=io.BytesIO(_build_text_pdf("Test Candidate")),
        )
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(analyze_resume(upload))

        self.assertEqual(ctx.exception.status_code, 503)
        self.assertIn("temporarily unavailable (503)", ctx.exception.detail)
        self.assertEqual(mock_sleep.call_count, 2)


if __name__ == "__main__":
    unittest.main()
