# Multilingual Knowledge Assistant

**Powered by Ollama RAG, `pgvector` & n8n Automation**

A local-first, multilingual Retrieval-Augmented Generation (RAG) web application supporting **English**, **Sinhala (සිංහල)**, and **Tamil (தமிழ்)** across PDFs, Word documents, text files, scanned images, and web pages—with grounded answers and page-level document citations.

---

## Features

- **Knowledge Chat (Page 1):**
  - Ask questions in English, Sinhala, or Tamil with a reply language selector (`Auto`, `English`, `Sinhala`, `Tamil`).
  - Press **`@`** (or click `@`) in the chat box to mention specific **Knowledge Bases (tags)** or **Indexed Documents**.
  - View collapsible **Document References** with source filename, page number, similarity score, and snippet.
- **Documents & Web Import (Page 2):**
  - Drag-and-drop upload for digital & scanned **PDFs** (automatic **Tesseract OCR** fallback for `eng+sin+tam`), **DOCX**, **TXT**, and **images** (`.png`, `.jpg`, `.tiff`, `.bmp`).
  - Scrape any public **URL**, generate an AI summary in English/Sinhala/Tamil, download the summary as `.md`, and save the page to your Knowledge Base.
- **Automation Hub (Page 3):**
  - Launch **n8n Workflow Studio** (`http://localhost:5678`) for scheduled web monitors and integrations.
  - Test n8n **Webhooks** directly from the UI and monitor **Pipeline Audit Logs** (`pipeline_logs` in PostgreSQL).

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, Lucide Icons |
| **Backend** | FastAPI, SQLAlchemy 2.0, `psycopg` (v3), `httpx`, BeautifulSoup4 |
| **Database** | PostgreSQL 16 + `pgvector` (HNSW cosine index) |
| **AI / LLM** | Ollama (`nomic-embed-text` 768-d embeddings + `gemma3:4b` chat) |
| **OCR** | PyMuPDF + Tesseract OCR (`eng+sin+tam`) |
| **Automation** | n8n (Docker) |

---

## Quick Start

### 1. Prerequisites
- **Docker Desktop**
- **Python 3.11+**
- **Node.js 18+**
- **Ollama** (running locally on port `11434`)
- **Tesseract-OCR** (with `eng`, `sin`, and `tam` language data for scanned PDFs/images)

### 2. Configure Environment & Start Docker Services
```powershell
Copy-Item .env.example .env
docker compose up -d
```
This starts:
- **PostgreSQL + `pgvector`** on `localhost:5433` (database: `SLTB_ChatBot`)
- **n8n** on `http://localhost:5678`

### 3. Pull Ollama Models
```powershell
ollama pull nomic-embed-text
ollama pull gemma3:4b
```

### 4. Start the FastAPI Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API docs: `http://localhost:8000/docs` | Health check: `http://localhost:8000/health`

### 5. Start the React Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser.

---

## API Endpoints

- `GET /health` — Check PostgreSQL (`pgvector`) and Ollama status
- `GET /documents` — List indexed documents (optional `?tag=` filter)
- `POST /documents/upload` — Upload and index a PDF, DOCX, TXT, or image
- `POST /documents/url` — Summarize and/or import a web page by URL
- `DELETE /documents/{document_id}` — Delete a document and its chunks
- `POST /chat` — Multilingual RAG query with `tags` / `document_ids` filtering and citations
- `GET /logs`, `POST /logs`, `DELETE /logs` — Pipeline audit log management
