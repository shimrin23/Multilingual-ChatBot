from dataclasses import dataclass

from app.services.extractor import ExtractedPage


@dataclass
class ChunkData:
    """A single text chunk with its position and source page number."""

    chunk_index: int
    page_number: int | None
    content: str


def _sanitize_text(text: str) -> str:
    """Remove NUL bytes and C0/C1 control characters rejected by PostgreSQL UTF-8."""
    cleaned_chars = [
        ch
        for ch in text
        if (ord(ch) >= 32 or ch in "\n\r\t") and not (127 <= ord(ch) <= 159)
    ]
    return " ".join("".join(cleaned_chars).split())


def _split_text(text: str, chunk_size: int, chunk_overlap: int) -> list[str]:
    """Split text into overlapping windows, preferring whitespace boundaries."""
    cleaned = _sanitize_text(text)
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]

    chunks: list[str] = []
    start = 0
    step_floor = max(1, chunk_size - chunk_overlap)

    while start < len(cleaned):
        end = min(start + chunk_size, len(cleaned))
        if end < len(cleaned):
            # Try to break cleanly at a space inside the second half of the window
            split_at = cleaned.rfind(" ", start + chunk_size // 2, end)
            if split_at != -1:
                end = split_at

        piece = cleaned[start:end].strip()
        if piece:
            chunks.append(piece)

        if end >= len(cleaned):
            break
        start = max(start + step_floor, end - chunk_overlap)

    return chunks


def chunk_pages(
    pages: list[ExtractedPage],
    chunk_size: int = 800,
    chunk_overlap: int = 150,
) -> list[ChunkData]:
    """Chunk extracted pages while preserving page numbers for citations."""
    results: list[ChunkData] = []
    chunk_index = 0

    for page in pages:
        for piece in _split_text(page.text, chunk_size=chunk_size, chunk_overlap=chunk_overlap):
            results.append(
                ChunkData(
                    chunk_index=chunk_index,
                    page_number=page.page_number,
                    content=piece,
                )
            )
            chunk_index += 1

    return results
