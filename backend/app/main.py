from contextlib import asynccontextmanager
import hashlib
from pathlib import Path
import httpx
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pytesseract import TesseractNotFoundError
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import check_db_health, get_db, init_db
from app.models import AutomationPipeline, Document, DocumentChunk, PipelineLog
from app.schemas import (
    ChatRequest,
    ChatResponse,
    DigestRequest,
    DigestResponse,
    PipelineCreate,
    PipelineLogCreate,
    PipelineLogResponse,
    PipelineResponse,
    PipelineTriggerRequest,
    PipelineUpdate,
    SourceReference,
    UrlIngestRequest,
    UrlIngestResponse,
)
from app.services.chunker import chunk_pages
from app.services.embeddings import generate_embeddings
from app.services.extractor import ExtractedPage, extract_text_from_file
from app.services.rag import build_rag_messages, generate_chat_answer, retrieve_relevant_chunks
from app.services.web_scraper import fetch_webpage_text


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database tables on application startup."""
    init_db()
    yield


app = FastAPI(
    title="Multilingual Document & PDF Chatbot",
    version="0.1.0",
    description="Multilingual RAG API (English, Sinhala, Tamil) for PDF, DOCX, TXT, and scanned image documents.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def check_ollama_health() -> dict:
    """Ping Ollama's /api/tags endpoint to verify it is running and list installed models."""
    url = f"{settings.ollama_base_url.rstrip('/')}/api/tags"
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            response = await client.get(url)
            response.raise_for_status()
            data = response.json()
            models = [m.get("name") for m in data.get("models", []) if m.get("name")]
            return {"status": "ok", "models": models}
    except Exception as exc:
        return {"status": "error", "detail": str(exc)}


def _record_log(
    db: Session,
    event_type: str,
    source: str,
    status: str,
    details: str | None = None,
) -> PipelineLog:
    """Persist a pipeline audit log entry without interrupting the caller on log failure."""
    entry = PipelineLog(
        event_type=event_type[:50],
        source=source[:255],
        status=status[:20],
        details=details,
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


@app.get("/")
def root() -> dict:
    """Basic root endpoint to confirm the API server is reachable."""
    return {"message": "Multilingual Document & PDF Chatbot API is running"}


@app.get("/health")
async def health() -> dict:
    """Check connectivity to both PostgreSQL (pgvector) and Ollama."""
    db_status = check_db_health()
    ollama_status = await check_ollama_health()

    overall = (
        "ok"
        if db_status["status"] == "ok" and ollama_status["status"] == "ok"
        else "degraded"
    )
    return {
        "status": overall,
        "database": db_status,
        "ollama": ollama_status,
    }


@app.get("/documents")
def list_documents(tag: str | None = None, db: Session = Depends(get_db)) -> list[dict]:
    """List ingested documents stored in PostgreSQL, optionally filtered by tag."""
    stmt = select(Document).order_by(Document.created_at.desc())
    if tag:
        stmt = stmt.where(Document.tag == tag)
    docs = db.scalars(stmt).all()
    return [
        {
            "id": d.id,
            "filename": d.filename,
            "file_type": d.file_type,
            "tag": d.tag,
            "language": d.language,
            "page_count": d.page_count,
            "created_at": d.created_at.isoformat(),
        }
        for d in docs
    ]


@app.post("/documents/upload")
async def upload_document(
    file: UploadFile = File(...),
    language: str | None = Form(default=None),
    tag: str = Form(default="General"),
    custom_filename: str | None = Form(default=None),
    db: Session = Depends(get_db),
) -> dict:
    """Extract text (with OCR fallback), chunk, embed, and store a document."""
    filename = (custom_filename.strip() if custom_filename else None) or file.filename or "untitled"
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    file_hash = hashlib.sha256(file_bytes).hexdigest()
    existing = db.scalar(
        select(Document).where(
            or_(
                Document.file_hash == file_hash,
                func.lower(Document.filename) == filename.lower(),
            )
        )
    )
    if existing:
        if existing.file_hash is None:
            existing.file_hash = file_hash
            db.commit()
        _record_log(
            db,
            event_type="file_upload",
            source=filename,
            status="skipped",
            details=f"Duplicate of '{existing.filename}' (ID {existing.id})",
        )
        return {
            "id": existing.id,
            "filename": existing.filename,
            "file_type": existing.file_type,
            "tag": existing.tag,
            "language": existing.language,
            "page_count": existing.page_count,
            "chunk_count": 0,
            "ocr_pages": 0,
            "duplicate": True,
        }

    try:
        pages = extract_text_from_file(filename, file_bytes)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except TesseractNotFoundError as exc:
        raise HTTPException(
            status_code=500,
            detail=(
                "Tesseract OCR executable not found. Install Tesseract-OCR and set "
                "TESSERACT_CMD in .env if it is not in PATH."
            ),
        ) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Text extraction failed: {exc}") from exc

    chunks = chunk_pages(pages)
    if not chunks:
        raise HTTPException(
            status_code=400,
            detail="No readable text could be extracted from the uploaded file.",
        )

    try:
        embeddings = await generate_embeddings([c.content for c in chunks])
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Embedding generation failed: {exc}") from exc

    file_type = Path(filename).suffix.lstrip(".").lower() or "unknown"
    page_numbers = [p.page_number for p in pages if p.page_number is not None]
    clean_tag = tag.strip()[:50] or "General"
    doc = Document(
        filename=filename,
        file_type=file_type,
        tag=clean_tag,
        file_hash=file_hash,
        language=language,
        page_count=max(page_numbers) if page_numbers else None,
    )
    doc.chunks = [
        DocumentChunk(
            chunk_index=chunk.chunk_index,
            page_number=chunk.page_number,
            content=chunk.content,
            embedding=embedding,
        )
        for chunk, embedding in zip(chunks, embeddings, strict=True)
    ]

    db.add(doc)
    db.commit()
    db.refresh(doc)

    ocr_pages = sum(1 for p in pages if p.used_ocr)
    _record_log(
        db,
        event_type="file_upload",
        source=doc.filename,
        status="success",
        details=f"{len(chunks)} chunks, {ocr_pages} OCR pages",
    )

    return {
        "id": doc.id,
        "filename": doc.filename,
        "file_type": doc.file_type,
        "tag": doc.tag,
        "language": doc.language,
        "page_count": doc.page_count,
        "chunk_count": len(chunks),
        "ocr_pages": ocr_pages,
        "duplicate": False,
    }


@app.delete("/documents/{document_id}")
def delete_document(document_id: int, db: Session = Depends(get_db)) -> dict:
    """Delete a document and all of its chunks from PostgreSQL."""
    doc = db.get(Document, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    filename = doc.filename
    db.delete(doc)
    db.commit()
    _record_log(
        db,
        event_type="document_delete",
        source=filename,
        status="success",
        details=f"Deleted document ID {document_id}",
    )
    return {"deleted": True, "id": document_id, "filename": filename}


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, db: Session = Depends(get_db)) -> ChatResponse:
    """Answer a user question using semantic search over SLTB documents and Ollama."""
    try:
        query_embedding = (await generate_embeddings([request.question]))[0]
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to embed question via Ollama: {exc}",
        ) from exc

    active_tags = request.tags if request.tags else ([request.tag] if request.tag else None)
    chunks = retrieve_relevant_chunks(
        db,
        query_embedding=query_embedding,
        top_k=request.top_k,
        tags=active_tags,
        document_ids=request.document_ids,
    )
    if not chunks:
        if request.document_ids or active_tags:
            scope_msg = "No matching content found in the selected Knowledge Base(s) or document(s)."
        else:
            scope_msg = "No documents have been uploaded yet. Please upload a PDF, DOCX, TXT, or image first."
        return ChatResponse(answer=scope_msg, sources=[])

    messages = build_rag_messages(
        question=request.question,
        chunks=chunks,
        language=request.language,
    )

    try:
        answer = await generate_chat_answer(messages)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Failed to generate answer via Ollama: {exc}",
        ) from exc

    sources = [
        SourceReference(
            source_number=item["source_number"],
            document_id=item["document_id"],
            filename=item["filename"],
            page_number=item["page_number"],
            similarity=item["similarity"],
            snippet=item["content"][:220] + ("..." if len(item["content"]) > 220 else ""),
        )
        for item in chunks
    ]
    return ChatResponse(answer=answer, sources=sources)


@app.post("/documents/url", response_model=UrlIngestResponse)
async def ingest_or_summarize_url(
    request: UrlIngestRequest,
    db: Session = Depends(get_db),
) -> UrlIngestResponse:
    """Fetch a web page by URL, optionally summarize it and/or import it into pgvector."""
    if not request.summarize and not request.import_to_kb:
        raise HTTPException(
            status_code=400,
            detail="Select at least one action: 'summarize' or 'import_to_kb'.",
        )

    url_str = str(request.url)
    try:
        title, page_text = await fetch_webpage_text(url_str)
    except ValueError as exc:
        _record_log(db, "url_ingest", url_str, "error", str(exc))
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        _record_log(db, "url_ingest", url_str, "error", f"{type(exc).__name__}: {exc}")
        raise HTTPException(status_code=502, detail=f"Failed to fetch URL: {exc}") from exc

    summary: str | None = None
    if request.summarize:
        summary_messages = [
            {
                "role": "system",
                "content": (
                    "You are a concise multilingual assistant. Summarize the web page accurately "
                    "using bullet points and key takeaways. You MUST write your entire summary "
                    f"in {request.language}."
                ),
            },
            {
                "role": "user",
                "content": f"Title: {title}\nURL: {url_str}\n\nContent:\n{page_text[:6000]}",
            },
        ]
        try:
            summary = await generate_chat_answer(summary_messages)
        except Exception as exc:
            raise HTTPException(
                status_code=502,
                detail=f"Summarization failed ({type(exc).__name__}): {exc}",
            ) from exc

    document_id: int | None = None
    chunk_count = 0
    if request.import_to_kb:
        chunks = chunk_pages([ExtractedPage(page_number=1, text=page_text)])
        if chunks:
            try:
                embeddings = await generate_embeddings([c.content for c in chunks])
            except Exception as exc:
                raise HTTPException(
                    status_code=502, detail=f"Embedding generation failed: {exc}"
                ) from exc

            clean_tag = request.tag.strip()[:50] or "Web"
            doc = Document(
                filename=title[:255],
                file_type="url",
                tag=clean_tag,
                language=request.language,
                page_count=1,
            )
            doc.chunks = [
                DocumentChunk(
                    chunk_index=chunk.chunk_index,
                    page_number=chunk.page_number,
                    content=chunk.content,
                    embedding=embedding,
                )
                for chunk, embedding in zip(chunks, embeddings, strict=True)
            ]
            db.add(doc)
            db.commit()
            db.refresh(doc)
            document_id = doc.id
            chunk_count = len(chunks)

    _record_log(
        db,
        event_type="url_ingest",
        source=url_str,
        status="success",
        details=(
            f"Summary: {'yes' if summary else 'no'}, "
            f"Imported: {chunk_count} chunks ({request.language})"
        ),
    )

    return UrlIngestResponse(
        url=url_str,
        title=title,
        summary=summary,
        imported=document_id is not None,
        document_id=document_id,
        chunk_count=chunk_count,
    )


@app.get("/logs", response_model=list[PipelineLogResponse])
def list_logs(limit: int = 50, db: Session = Depends(get_db)) -> list[PipelineLogResponse]:
    """Return recent pipeline and automation audit logs."""
    rows = db.scalars(
        select(PipelineLog).order_by(PipelineLog.created_at.desc()).limit(min(limit, 200))
    ).all()
    return [
        PipelineLogResponse(
            id=row.id,
            event_type=row.event_type,
            source=row.source,
            status=row.status,
            details=row.details,
            created_at=row.created_at.isoformat(),
        )
        for row in rows
    ]


@app.post("/logs", response_model=PipelineLogResponse)
def create_log(payload: PipelineLogCreate, db: Session = Depends(get_db)) -> PipelineLogResponse:
    """Record a custom pipeline or n8n workflow audit log."""
    row = _record_log(
        db,
        event_type=payload.event_type,
        source=payload.source,
        status=payload.status,
        details=payload.details,
    )
    return PipelineLogResponse(
        id=row.id,
        event_type=row.event_type,
        source=row.source,
        status=row.status,
        details=row.details,
        created_at=row.created_at.isoformat(),
    )


@app.delete("/logs")
def clear_logs(db: Session = Depends(get_db)) -> dict:
    """Clear all pipeline audit logs."""
    db.execute(delete(PipelineLog))
    db.commit()
    return {"cleared": True}


@app.get("/pipelines", response_model=list[PipelineResponse])
def list_pipelines(db: Session = Depends(get_db)) -> list[PipelineResponse]:
    """List all saved n8n pipeline cards."""
    rows = db.scalars(select(AutomationPipeline).order_by(AutomationPipeline.id.asc())).all()
    return [
        PipelineResponse(
            id=r.id,
            name=r.name,
            description=r.description,
            action_label=r.action_label,
            webhook_url=r.webhook_url,
            is_active=r.is_active,
        )
        for r in rows
    ]


@app.post("/pipelines", response_model=PipelineResponse)
def create_pipeline(
    payload: PipelineCreate, db: Session = Depends(get_db)
) -> PipelineResponse:
    """Create a new saved n8n pipeline card."""
    row = AutomationPipeline(
        name=payload.name.strip(),
        description=payload.description.strip(),
        action_label=payload.action_label.strip(),
        webhook_url=payload.webhook_url.strip() if payload.webhook_url else None,
        is_active=payload.is_active,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return PipelineResponse(
        id=row.id,
        name=row.name,
        description=row.description,
        action_label=row.action_label,
        webhook_url=row.webhook_url,
        is_active=row.is_active,
    )


@app.patch("/pipelines/{pipeline_id}", response_model=PipelineResponse)
def update_pipeline(
    pipeline_id: int, payload: PipelineUpdate, db: Session = Depends(get_db)
) -> PipelineResponse:
    """Update a saved n8n pipeline's webhook URL, active state, or labels."""
    row = db.get(AutomationPipeline, pipeline_id)
    if not row:
        raise HTTPException(status_code=404, detail="Pipeline not found.")

    if payload.name is not None:
        row.name = payload.name.strip()
    if payload.description is not None:
        row.description = payload.description.strip()
    if payload.action_label is not None:
        row.action_label = payload.action_label.strip()
    if payload.webhook_url is not None:
        row.webhook_url = payload.webhook_url.strip() or None
    if payload.is_active is not None:
        row.is_active = payload.is_active

    db.commit()
    db.refresh(row)
    return PipelineResponse(
        id=row.id,
        name=row.name,
        description=row.description,
        action_label=row.action_label,
        webhook_url=row.webhook_url,
        is_active=row.is_active,
    )


@app.delete("/pipelines/{pipeline_id}")
def delete_pipeline(pipeline_id: int, db: Session = Depends(get_db)) -> dict:
    """Delete a saved n8n pipeline card."""
    row = db.get(AutomationPipeline, pipeline_id)
    if not row:
        raise HTTPException(status_code=404, detail="Pipeline not found.")
    db.delete(row)
    db.commit()
    return {"deleted": True, "id": pipeline_id}


@app.post("/pipelines/{pipeline_id}/trigger")
async def trigger_pipeline(
    pipeline_id: int,
    body: PipelineTriggerRequest | None = None,
    db: Session = Depends(get_db),
) -> dict:
    """Trigger a saved n8n pipeline webhook from the backend and log the result."""
    row = db.get(AutomationPipeline, pipeline_id)
    if not row:
        raise HTTPException(status_code=404, detail="Pipeline not found.")
    if not row.webhook_url:
        raise HTTPException(
            status_code=400,
            detail="No webhook URL configured yet. Click the settings icon on this card to add one.",
        )

    # Translate localhost -> host.docker.internal is NOT needed here since FastAPI runs on host
    payload = body.payload if body else {"pipeline": row.name}
    try:
        async with httpx.AsyncClient(timeout=300.0) as client:
            resp = await client.post(row.webhook_url, json=payload)
        _record_log(
            db,
            event_type="pipeline_trigger",
            source=row.name,
            status="success" if resp.is_success else "error",
            details=f"HTTP {resp.status_code}",
        )
        return {
            "status": resp.status_code,
            "ok": resp.is_success,
            "body": resp.text[:500],
        }
    except Exception as exc:
        _record_log(
            db,
            event_type="pipeline_trigger",
            source=row.name,
            status="error",
            details=f"{type(exc).__name__}: {exc}",
        )
        raise HTTPException(
            status_code=502, detail=f"Webhook call failed ({type(exc).__name__}): {exc}"
        ) from exc


@app.post("/documents/digest", response_model=DigestResponse)
async def generate_documents_digest(
    request: DigestRequest | None = None,
    db: Session = Depends(get_db),
) -> DigestResponse:
    """Summarize every indexed document by sampling initial chunks from each file."""
    req = request or DigestRequest()
    stmt = select(Document).order_by(Document.created_at.desc())
    if req.tag:
        stmt = stmt.where(Document.tag == req.tag)
    docs = db.scalars(stmt).all()

    if not docs:
        return DigestResponse(
            digest="No documents are currently in the Knowledge Base.",
            document_count=0,
            documents=[],
        )

    sections: list[str] = []
    for doc in docs:
        chunks = db.scalars(
            select(DocumentChunk)
            .where(DocumentChunk.document_id == doc.id)
            .order_by(DocumentChunk.chunk_index.asc())
            .limit(req.chunks_per_doc)
        ).all()
        excerpt = " ".join(c.content for c in chunks)[:700].strip()
        sections.append(f"Document: {doc.filename} [Tag: {doc.tag}]\nExcerpt: {excerpt}")

    combined_context = "\n\n---\n\n".join(sections)[:10000]
    messages = [
        {
            "role": "system",
            "content": (
                "You are a concise multilingual assistant. Summarize EVERY document listed "
                "below by giving 1-2 short bullet points per document under its exact filename. "
                f"Do not skip any document. Write your entire response in {req.language}."
            ),
        },
        {"role": "user", "content": combined_context},
    ]

    try:
        digest = await generate_chat_answer(messages)
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Digest generation failed ({type(exc).__name__}): {exc}",
        ) from exc

    return DigestResponse(
        digest=digest,
        document_count=len(docs),
        documents=[d.filename for d in docs],
    )
