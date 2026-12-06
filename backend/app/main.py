from contextlib import asynccontextmanager
from pathlib import Path
import httpx
from fastapi import Depends, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pytesseract import TesseractNotFoundError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import check_db_health, get_db, init_db
from app.models import Document, DocumentChunk
from app.schemas import (
    ChatRequest,
    ChatResponse,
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
def list_documents(db: Session = Depends(get_db)) -> list[dict]:
    """List all ingested documents stored in PostgreSQL."""
    docs = db.scalars(select(Document).order_by(Document.created_at.desc())).all()
    return [
        {
            "id": d.id,
            "filename": d.filename,
            "file_type": d.file_type,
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
    db: Session = Depends(get_db),
) -> dict:
    """Extract text (with OCR fallback), chunk, embed, and store a procurement document."""
    filename = file.filename or "untitled"
    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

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
    doc = Document(
        filename=filename,
        file_type=file_type,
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

    return {
        "id": doc.id,
        "filename": doc.filename,
        "file_type": doc.file_type,
        "language": doc.language,
        "page_count": doc.page_count,
        "chunk_count": len(chunks),
        "ocr_pages": sum(1 for p in pages if p.used_ocr),
    }


@app.delete("/documents/{document_id}")
def delete_document(document_id: int, db: Session = Depends(get_db)) -> dict:
    """Delete a document and all of its chunks from PostgreSQL."""
    doc = db.get(Document, document_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")

    db.delete(doc)
    db.commit()
    return {"deleted": True, "id": document_id, "filename": doc.filename}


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

    chunks = retrieve_relevant_chunks(db, query_embedding=query_embedding, top_k=request.top_k)
    if not chunks:
        return ChatResponse(
            answer="No documents have been uploaded yet. Please upload a PDF, DOCX, TXT, or image first.",
            sources=[],
        )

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
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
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

            doc = Document(
                filename=title[:255],
                file_type="url",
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

    return UrlIngestResponse(
        url=url_str,
        title=title,
        summary=summary,
        imported=document_id is not None,
        document_id=document_id,
        chunk_count=chunk_count,
    )
