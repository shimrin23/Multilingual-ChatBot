from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

import fitz  # PyMuPDF
import pytesseract
from docx import Document as DocxDocument
from PIL import Image

from app.config import settings

# Minimum characters on a PDF page before we treat it as scanned and run OCR
MIN_TEXT_CHARS_PER_PAGE = 20
IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".tiff", ".tif", ".bmp"}
SUPPORTED_EXTENSIONS = {".pdf", ".docx", ".txt"} | IMAGE_EXTENSIONS


@dataclass
class ExtractedPage:
    """Text extracted from a single page (or whole document when unpaginated)."""

    page_number: int | None
    text: str
    used_ocr: bool = False


def _configure_tesseract() -> None:
    """Point pytesseract to a custom executable path if configured in .env."""
    if settings.tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = settings.tesseract_cmd


def _ocr_image(image: Image.Image) -> str:
    """Run Tesseract OCR on a PIL Image using configured languages."""
    _configure_tesseract()
    return pytesseract.image_to_string(image, lang=settings.ocr_languages).strip()


def _extract_pdf(file_bytes: bytes) -> list[ExtractedPage]:
    """Extract text per PDF page, falling back to OCR for scanned pages."""
    pages: list[ExtractedPage] = []
    with fitz.open(stream=file_bytes, filetype="pdf") as pdf:
        for idx, page in enumerate(pdf, start=1):
            text = page.get_text("text").strip()
            if len(text) >= MIN_TEXT_CHARS_PER_PAGE:
                pages.append(ExtractedPage(page_number=idx, text=text, used_ocr=False))
                continue

            # Render scanned page at 300 DPI for accurate Sinhala/Tamil/English OCR
            pix = page.get_pixmap(dpi=300)
            img = Image.open(BytesIO(pix.tobytes("png")))
            ocr_text = _ocr_image(img)
            if ocr_text:
                pages.append(ExtractedPage(page_number=idx, text=ocr_text, used_ocr=True))
    return pages


def _extract_docx(file_bytes: bytes) -> list[ExtractedPage]:
    """Extract paragraphs and table cells from a .docx file."""
    doc = DocxDocument(BytesIO(file_bytes))
    parts: list[str] = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                parts.append(row_text)
    combined = "\n".join(parts).strip()
    return [ExtractedPage(page_number=None, text=combined)] if combined else []


def _extract_txt(file_bytes: bytes) -> list[ExtractedPage]:
    """Decode a plain-text file as UTF-8."""
    text = file_bytes.decode("utf-8", errors="replace").strip()
    return [ExtractedPage(page_number=None, text=text)] if text else []


def _extract_image(file_bytes: bytes) -> list[ExtractedPage]:
    """Run OCR on a standalone image file."""
    img = Image.open(BytesIO(file_bytes))
    text = _ocr_image(img)
    return [ExtractedPage(page_number=1, text=text, used_ocr=True)] if text else []


def extract_text_from_file(filename: str, file_bytes: bytes) -> list[ExtractedPage]:
    """Extract text pages from PDF, DOCX, TXT, or image files."""
    ext = Path(filename).suffix.lower()
    if ext not in SUPPORTED_EXTENSIONS:
        raise ValueError(
            f"Unsupported file type '{ext}'. Supported: {', '.join(sorted(SUPPORTED_EXTENSIONS))}"
        )

    if ext == ".pdf":
        return _extract_pdf(file_bytes)
    if ext == ".docx":
        return _extract_docx(file_bytes)
    if ext == ".txt":
        return _extract_txt(file_bytes)
    return _extract_image(file_bytes)
