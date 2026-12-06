import httpx
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Document, DocumentChunk

SYSTEM_PROMPT = """You are a helpful multilingual document assistant.
Answer the user's question ONLY using the provided context excerpts below.
Rules:
1. Do NOT invent or assume facts that are not in the context.
2. Cite your sources inline using [Source 1], [Source 2], etc., matching the provided source numbers.
3. If the context does not contain enough information to answer, clearly state that the uploaded documents do not cover this.
4. Reply in the same language as the user's question (English, Sinhala, or Tamil), unless a specific reply language is requested."""


def retrieve_relevant_chunks(
    db: Session,
    query_embedding: list[float],
    top_k: int = 5,
    tags: list[str] | None = None,
    document_ids: list[int] | None = None,
) -> list[dict]:
    """Find the top-k most semantically similar chunks, optionally filtered by tags or document IDs."""
    distance_expr = DocumentChunk.embedding.cosine_distance(query_embedding)
    stmt = (
        select(DocumentChunk, Document, distance_expr.label("distance"))
        .join(Document, DocumentChunk.document_id == Document.id)
    )
    if document_ids and tags:
        stmt = stmt.where(or_(Document.id.in_(document_ids), Document.tag.in_(tags)))
    elif document_ids:
        stmt = stmt.where(Document.id.in_(document_ids))
    elif tags:
        stmt = stmt.where(Document.tag.in_(tags))

    stmt = stmt.order_by(distance_expr.asc()).limit(top_k)
    rows = db.execute(stmt).all()

    results: list[dict] = []
    for idx, (chunk, doc, distance) in enumerate(rows, start=1):
        similarity = round(max(0.0, 1.0 - float(distance)), 4)
        results.append(
            {
                "source_number": idx,
                "document_id": doc.id,
                "filename": doc.filename,
                "page_number": chunk.page_number,
                "similarity": similarity,
                "content": chunk.content,
            }
        )
    return results


def build_rag_messages(
    question: str,
    chunks: list[dict],
    language: str | None = None,
) -> list[dict[str, str]]:
    """Format retrieved chunks and the user question into Ollama chat messages."""
    context_blocks = []
    for item in chunks:
        page_label = f"Page {item['page_number']}" if item["page_number"] is not None else "N/A"
        context_blocks.append(
            f"[Source {item['source_number']}] File: {item['filename']} ({page_label})\n"
            f"{item['content']}"
        )

    context_text = "\n\n---\n\n".join(context_blocks)
    if language:
        language_instruction = (
            f"\n\nIMPORTANT: You MUST write your entire final answer in {language} "
            f"(even if the context excerpts are in another language). Keep [Source N] citations as-is."
        )
    else:
        language_instruction = (
            "\n\nIMPORTANT: Write your answer in the exact same language and script "
            "as the Question above (English, Sinhala, or Tamil)."
        )

    user_content = (
        f"Context:\n{context_text}\n\n"
        f"Question: {question}{language_instruction}"
    )

    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_content},
    ]


async def generate_chat_answer(messages: list[dict[str, str]]) -> str:
    """Call Ollama's /api/chat endpoint to generate a grounded response."""
    url = f"{settings.ollama_base_url.rstrip('/')}/api/chat"
    payload = {
        "model": settings.ollama_chat_model,
        "messages": messages,
        "stream": False,
        "options": {"temperature": 0.2},
    }

    async with httpx.AsyncClient(timeout=300.0) as client:
        response = await client.post(url, json=payload)
        response.raise_for_status()
        data = response.json()

    return data.get("message", {}).get("content", "").strip()
