from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    """Request payload for asking a question against uploaded SLTB documents."""

    question: str = Field(..., min_length=1, description="User question in English, Sinhala, or Tamil.")
    top_k: int = Field(default=5, ge=1, le=20, description="Number of top matching chunks to retrieve.")
    language: str | None = Field(
        default=None,
        description="Optional reply language override (e.g., 'English', 'Sinhala', 'Tamil').",
    )


class SourceReference(BaseModel):
    """Citation metadata for a retrieved document chunk."""

    source_number: int
    document_id: int
    filename: str
    page_number: int | None
    similarity: float
    snippet: str


class ChatResponse(BaseModel):
    """Grounded RAG response with document references."""

    answer: str
    sources: list[SourceReference]
