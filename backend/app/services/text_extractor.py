import io
import re
from pathlib import Path

from docx import Document
from pypdf import PdfReader

ALLOWED_EXTENSIONS = {".pdf", ".docx"}
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


def validate_resume_file(filename: str | None, content: bytes) -> str:
    """Validate extension and size. Returns normalized extension ('.pdf' or '.docx')."""
    if not filename:
        raise ValueError("Missing filename. Please upload a PDF or DOCX resume.")

    extension = Path(filename).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file type '{extension or 'unknown'}'. Only PDF and DOCX files are allowed."
        )

    if not content:
        raise ValueError("The uploaded file is empty.")

    if len(content) > MAX_FILE_SIZE_BYTES:
        raise ValueError("File is too large. Maximum allowed size is 5 MB.")

    return extension


def _clean_text(raw_text: str) -> str:
    """Normalize whitespace and strip stray control characters."""
    # Remove null bytes and normalize line endings
    text = raw_text.replace("\x00", " ").replace("\r\n", "\n").replace("\r", "\n")
    # Collapse repeated spaces/tabs inside lines
    text = re.sub(r"[ \t]+", " ", text)
    # Trim trailing whitespace on each line
    lines = [line.strip() for line in text.split("\n")]
    cleaned = "\n".join(lines)
    # Collapse 3+ blank lines down to a single blank line
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned).strip()
    return cleaned


def _extract_pdf_text(content: bytes) -> str:
    """Extract selectable text from every page of a PDF file."""
    try:
        reader = PdfReader(io.BytesIO(content))
        if reader.is_encrypted:
            raise ValueError(
                "Password-protected PDFs are not supported. Please upload an unlocked PDF."
            )
        page_texts: list[str] = []
        for page in reader.pages:
            page_text = page.extract_text() or ""
            if page_text.strip():
                page_texts.append(page_text)
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"Could not read PDF file: {exc}") from exc

    return "\n\n".join(page_texts)


def _extract_docx_text(content: bytes) -> str:
    """Extract text from paragraphs and tables inside a DOCX file."""
    try:
        doc = Document(io.BytesIO(content))
    except Exception as exc:
        raise ValueError(f"Could not read DOCX file: {exc}") from exc

    parts: list[str] = []

    for paragraph in doc.paragraphs:
        if paragraph.text.strip():
            parts.append(paragraph.text)

    # Many resumes place contact details or skills inside tables.
    for table in doc.tables:
        for row in table.rows:
            row_values = [cell.text.strip() for cell in row.cells if cell.text.strip()]
            if row_values:
                parts.append(" | ".join(row_values))

    return "\n".join(parts)


def extract_resume_text(filename: str | None, content: bytes) -> tuple[str, str]:
    """Validate and extract clean text from a PDF or DOCX resume.

    Returns (file_type, cleaned_text) where file_type is 'pdf' or 'docx'.
    """
    extension = validate_resume_file(filename, content)

    if extension == ".pdf":
        raw_text = _extract_pdf_text(content)
    else:
        raw_text = _extract_docx_text(content)

    cleaned = _clean_text(raw_text)
    if not cleaned:
        raise ValueError(
            "No readable text was found in this file. If it is a scanned image PDF, "
            "please upload a text-based PDF or DOCX resume."
        )

    return extension.lstrip("."), cleaned
