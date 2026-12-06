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
    import app.models  # noqa: F401 - ensures models are registered on Base.metadata

    Base.metadata.create_all(bind=engine)
    # Safely add new columns to existing tables without losing indexed documents
    with engine.begin() as conn:
        conn.execute(
            text(
                "ALTER TABLE documents ADD COLUMN IF NOT EXISTS "
                "tag VARCHAR(50) NOT NULL DEFAULT 'General'"
            )
        )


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
