import io
import unittest

from docx import Document
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from app.services.file_storage import UPLOADS_DIR, delete_stored_file, save_uploaded_file
from app.services.text_extractor import extract_resume_text


def _build_text_pdf(text: str) -> bytes:
    """Create a minimal in-memory PDF containing selectable text."""
    writer = PdfWriter()
    page = writer.add_blank_page(width=612, height=792)

    font_dict = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font_dict})}
    )

    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = DecodedStreamObject()
    stream.set_data(f"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET".encode("latin-1"))
    page[NameObject("/Contents")] = writer._add_object(stream)

    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def _build_blank_pdf() -> bytes:
    """Create a valid PDF with no selectable text (simulates a scanned image PDF)."""
    writer = PdfWriter()
    writer.add_blank_page(width=612, height=792)
    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def _build_docx(paragraphs: list[str], table_rows: list[list[str]] | None = None) -> bytes:
    """Create an in-memory DOCX document with paragraphs and optional table rows."""
    doc = Document()
    for para in paragraphs:
        doc.add_paragraph(para)
    if table_rows:
        table = doc.add_table(rows=len(table_rows), cols=len(table_rows[0]))
        for r_idx, row in enumerate(table_rows):
            for c_idx, val in enumerate(row):
                table.cell(r_idx, c_idx).text = val

    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


class ResumeExtractionTests(unittest.TestCase):
    def test_extract_pdf_text_success(self) -> None:
        pdf_bytes = _build_text_pdf("Jane Doe - Senior Python FastAPI Engineer")
        file_type, text = extract_resume_text("jane_doe_resume.pdf", pdf_bytes)
        self.assertEqual(file_type, "pdf")
        self.assertIn("Jane Doe", text)
        self.assertIn("FastAPI", text)

    def test_extract_docx_text_success_with_table(self) -> None:
        docx_bytes = _build_docx(
            paragraphs=["John Smith", "Backend Developer with 5 years experience"],
            table_rows=[["Skills", "Python, SQLAlchemy, FastAPI"]],
        )
        file_type, text = extract_resume_text("john_smith.docx", docx_bytes)
        self.assertEqual(file_type, "docx")
        self.assertIn("John Smith", text)
        self.assertIn("Skills | Python, SQLAlchemy, FastAPI", text)

    def test_unsupported_file_format_raises_value_error(self) -> None:
        with self.assertRaises(ValueError) as ctx:
            extract_resume_text("resume.txt", b"Plain text resume")
        self.assertIn("Unsupported file type '.txt'", str(ctx.exception))

    def test_empty_file_raises_value_error(self) -> None:
        with self.assertRaises(ValueError) as ctx:
            extract_resume_text("empty.pdf", b"")
        self.assertIn("empty", str(ctx.exception).lower())

    def test_scanned_pdf_without_text_raises_value_error(self) -> None:
        blank_pdf = _build_blank_pdf()
        with self.assertRaises(ValueError) as ctx:
            extract_resume_text("scanned_resume.pdf", blank_pdf)
        self.assertIn("scanned image PDF", str(ctx.exception))

    def test_file_storage_saves_inside_uploads_dir(self) -> None:
        stored_name, stored_path = save_uploaded_file("test resume.pdf", b"%PDF-1.4 test")
        try:
            self.assertEqual(stored_path.parent, UPLOADS_DIR)
            self.assertTrue(stored_path.exists())
            self.assertTrue(stored_name.endswith("_test_resume.pdf"))
        finally:
            delete_stored_file(stored_name)


if __name__ == "__main__":
    unittest.main()
