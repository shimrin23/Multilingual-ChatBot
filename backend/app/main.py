from contextlib import asynccontextmanager
import httpx
from fastapi import Depends, FastAPI
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import check_db_health, get_db, init_db
from app.models import Document


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database tables on application startup."""
    init_db()
    yield


app = FastAPI(
    title="SLTB Procurement RAG Chatbot",
    version="0.1.0",
    description="Multilingual RAG API (English, Sinhala, Tamil) for SLTB procurement documents.",
    lifespan=lifespan,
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
    return {"message": "SLTB Procurement RAG Chatbot API is running"}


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
