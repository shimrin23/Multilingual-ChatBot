from pydantic import BaseModel, Field, HttpUrl


class ChatRequest(BaseModel):
    """Request payload for asking a question against uploaded SLTB documents."""

    question: str = Field(..., min_length=1, description="User question in English, Sinhala, or Tamil.")
    top_k: int = Field(default=5, ge=1, le=20, description="Number of top matching chunks to retrieve.")
    language: str | None = Field(
        default=None,
        description="Optional reply language override (e.g., 'English', 'Sinhala', 'Tamil').",
    )
    tag: str | None = Field(
        default=None,
        description="Optional single Knowledge Base tag to restrict document search.",
    )
    tags: list[str] | None = Field(
        default=None,
        description="Optional list of Knowledge Base tags to restrict document search.",
    )
    document_ids: list[int] | None = Field(
        default=None,
        description="Optional list of indexed document IDs to restrict search.",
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


class UrlIngestRequest(BaseModel):
    """Request payload for summarizing and/or importing a web page by URL."""

    url: HttpUrl
    language: str = Field(
        default="English",
        description="Summary language: English, Sinhala, or Tamil.",
    )
    tag: str = Field(
        default="Web",
        min_length=1,
        max_length=50,
        description="Knowledge Base tag for the imported page.",
    )
    summarize: bool = True
    import_to_kb: bool = True


class UrlIngestResponse(BaseModel):
    """Result of summarizing and/or importing a web page."""

    url: str
    title: str
    summary: str | None = None
    imported: bool
    document_id: int | None = None
    chunk_count: int = 0


class PipelineLogCreate(BaseModel):
    """Payload to record a custom pipeline or n8n automation event."""

    event_type: str = Field(..., min_length=1, max_length=50)
    source: str = Field(..., min_length=1, max_length=255)
    status: str = Field(default="success", max_length=20)
    details: str | None = None


class PipelineLogResponse(BaseModel):
    """Serialized audit log entry returned to the Automation Hub."""

    id: int
    event_type: str
    source: str
    status: str
    details: str | None
    created_at: str


class PipelineCreate(BaseModel):
    """Payload to create a saved n8n pipeline card."""

    name: str = Field(..., min_length=1, max_length=100)
    description: str = Field(..., min_length=1, max_length=255)
    action_label: str = Field(default="Run Now", min_length=1, max_length=50)
    webhook_url: str | None = Field(default=None, max_length=500)
    is_active: bool = True


class PipelineUpdate(BaseModel):
    """Payload to update a saved n8n pipeline card."""

    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, min_length=1, max_length=255)
    action_label: str | None = Field(default=None, min_length=1, max_length=50)
    webhook_url: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None


class PipelineResponse(BaseModel):
    """Serialized saved n8n pipeline card."""

    id: int
    name: str
    description: str
    action_label: str
    webhook_url: str | None
    is_active: bool


class PipelineTriggerRequest(BaseModel):
    """Optional JSON payload sent when triggering a saved n8n pipeline."""

    payload: dict = Field(default_factory=dict)


class DigestRequest(BaseModel):
    """Request payload for summarizing every document in the Knowledge Base."""

    language: str = Field(default="English", description="Reply language: English, Sinhala, or Tamil.")
    chunks_per_doc: int = Field(default=2, ge=1, le=5)
    tag: str | None = Field(default=None, max_length=50)


class DigestResponse(BaseModel):
    """Multi-document digest across all indexed files."""

    digest: str
    document_count: int
    documents: list[str]
