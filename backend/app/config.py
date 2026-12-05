from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import URL

# Resolve the root .env file regardless of which directory uvicorn is launched from
ROOT_ENV_PATH = Path(__file__).resolve().parents[2] / ".env"


class Settings(BaseSettings):
    """Application settings loaded from the project root .env file."""

    postgres_user: str = "sltb_user"
    postgres_password: str = "sltb_password"
    postgres_db: str = "SLTB_ChatBot"
    postgres_host: str = "localhost"
    postgres_port: int = 5433
    ollama_base_url: str = "http://localhost:11434"
    ollama_embed_model: str = "nomic-embed-text"
    ollama_chat_model: str = "llama3.2:3b"
    embedding_dim: int = 768
    tesseract_cmd: str | None = None
    ocr_languages: str = "eng+sin+tam"

    model_config = SettingsConfigDict(
        env_file=ROOT_ENV_PATH,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def database_url(self) -> URL:
        """Build a safe SQLAlchemy connection URL (handles special characters in passwords)."""
        return URL.create(
            drivername="postgresql+psycopg",
            username=self.postgres_user,
            password=self.postgres_password,
            host=self.postgres_host,
            port=self.postgres_port,
            database=self.postgres_db,
        )


settings = Settings()
