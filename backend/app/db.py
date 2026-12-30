from collections.abc import Generator
from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.config import settings

# pool_pre_ping=True checks stale connections before reusing them
engine = create_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


def init_db() -> None:
    """Create database tables and indexes if they do not already exist."""
    from sqlalchemy import select
    from app.models import AutomationPipeline  # noqa: F401 - ensures models are registered

    Base.metadata.create_all(bind=engine)
    # Safely add new columns to existing tables without losing indexed documents
    with engine.begin() as conn:
        conn.execute(
            text(
                "ALTER TABLE documents ADD COLUMN IF NOT EXISTS "
                "tag VARCHAR(50) NOT NULL DEFAULT 'General'"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE documents ADD COLUMN IF NOT EXISTS "
                "file_hash VARCHAR(64)"
            )
        )
        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_documents_file_hash "
                "ON documents (file_hash)"
            )
        )
        conn.execute(
            text(
                "ALTER TABLE automation_pipelines "
                "ALTER COLUMN webhook_url DROP NOT NULL"
            )
        )

    # Seed starter n8n pipeline cards once if the table is empty
    with SessionLocal() as db:
        existing = db.scalar(select(AutomationPipeline.id).limit(1))
        if existing is None:
            db.add_all(
                [
                    AutomationPipeline(
                        name="Folder & Google Drive Watcher",
                        description="Sync incoming PDFs and docs into your Knowledge Base.",
                        action_label="Sync Now",
                        is_active=True,
                    ),
                    AutomationPipeline(
                        name="Telegram Q&A Bridge",
                        description="Forward Telegram bot questions to Knowledge Chat.",
                        action_label="Get Data",
                        is_active=True,
                    ),
                    AutomationPipeline(
                        name="Email Summary Alerts",
                        description="Send scheduled digests and alerts via Gmail.",
                        action_label="Send Summary",
                        is_active=False,
                    ),
                ]
            )
            db.commit()


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency that yields a database session and closes it afterward."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_db_health() -> dict:
    """Verify PostgreSQL connectivity and confirm the pgvector extension is enabled."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
            vector_version = conn.execute(
                text("SELECT extversion FROM pg_extension WHERE extname = 'vector'")
            ).scalar()

        if not vector_version:
            return {
                "status": "error",
                "database": settings.postgres_db,
                "detail": "Connected to PostgreSQL, but pgvector extension is not enabled.",
            }

        return {
            "status": "ok",
            "database": settings.postgres_db,
            "pgvector_version": vector_version,
        }
    except Exception as exc:
        return {
            "status": "error",
            "database": settings.postgres_db,
            "detail": str(exc),
        }
