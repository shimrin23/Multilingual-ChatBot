import httpx

from app.config import settings


async def generate_embeddings(texts: list[str], batch_size: int = 16) -> list[list[float]]:
    """Generate vector embeddings for a list of texts using Ollama's /api/embed endpoint."""
    if not texts:
        return []

    url = f"{settings.ollama_base_url.rstrip('/')}/api/embed"
    all_embeddings: list[list[float]] = []

    async with httpx.AsyncClient(timeout=120.0) as client:
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            response = await client.post(
                url,
                json={"model": settings.ollama_embed_model, "input": batch},
            )
            response.raise_for_status()
            data = response.json()
            embeddings = data.get("embeddings", [])
            if len(embeddings) != len(batch):
                raise RuntimeError(
                    f"Expected {len(batch)} embeddings from Ollama, got {len(embeddings)}."
                )
            all_embeddings.extend(embeddings)

    return all_embeddings
