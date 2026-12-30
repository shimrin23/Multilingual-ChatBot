# Multilingual Knowledge Assistant

**Powered by Ollama RAG, `pgvector` & n8n Automation**

A local-first, multilingual Retrieval-Augmented Generation (RAG) web app supporting **English**, **Sinhala (සිංහල)**, and **Tamil (தமிழ்)** across PDFs, Word documents, text files, scanned images, and web pages—with page-level document citations and n8n workflow automations.

---

## Screenshots

### 1. Knowledge Chat
![Knowledge Chat](docs/screenshots/knowledge-chat.png)

### 2. Documents & Web Import
![Documents & Web Import](docs/screenshots/documents-web-import.png)

### 3. Automation Hub
![Automation Hub](docs/screenshots/automation-hub.png)

---

## Features

- **Knowledge Chat:**
  - Multilingual Q&A (English, Sinhala, Tamil) with collapsible **Document References** & page numbers.
  - **`@` Mention Picker** to filter searches by Knowledge Base tags or individual files.
- **Documents & Web Import:**
  - Drag-and-drop **PDF, DOCX, TXT, and scanned images** (automatic **Tesseract OCR** for `eng+sin+tam`).
  - **Web Page Summarizer & Importer** with Markdown (`.md`) export.
- **Automation Hub (n8n):**
  - **Google Drive Watcher** to sync cloud folders into your Knowledge Base.
  - **Telegram Bot** to ask questions or upload files directly from mobile.
  - **Gmail Alerts** for multi-document summary digests (`/documents/digest`) and file lists.
  - **Pipeline Audit Logs** tracked in PostgreSQL.

---

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, Lucide Icons
- **Backend:** FastAPI, SQLAlchemy, `psycopg`, BeautifulSoup4, PyMuPDF & Tesseract OCR
- **Database:** PostgreSQL 16 + `pgvector` (HNSW cosine index)
- **Local AI:** Ollama (`nomic-embed-text` + `gemma3:4b`)
- **Automation:** Docker Compose & n8n

---

## Quick Start

### 1. Prerequisites
- Docker Desktop, Python 3.11+, Node.js 18+, Ollama, and Tesseract-OCR (`eng`, `sin`, `tam`)

### 2. Start Docker Services (PostgreSQL + `pgvector` & n8n)
```powershell
Copy-Item .env.example .env
docker compose up -d
```

### 3. Pull Ollama Models
```powershell
ollama pull nomic-embed-text
ollama pull gemma3:4b
```

### 4. Start Backend (FastAPI)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 5. Start Frontend (React)
```powershell
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** (`http://localhost:5678` for n8n, `http://localhost:8000/docs` for API docs).
