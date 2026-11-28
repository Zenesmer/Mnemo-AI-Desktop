# Mnemo-AI
Mnemo AI is an AI-powered study assistant inspired by NotebookLM, designed to make learning smarter and more organized through document-based RAG chat, AI summaries, quizzes, flashcards, mind maps, progress tracking, and personalized study planning.

# Mnemo AI — Interactive Academic AI Study Partner

> **CSE 299 Junior Design Project**  
> *Turn Your Course Materials into an Interactive Study Partner.*

---

## 1. Project Introduction & Problem Statement

University students regularly accumulate hundreds of pages of lecture slides, textbook readings, and research papers across diverse subjects. Traditional study methods often lead to passive reading, cognitive fatigue, and difficulty testing retention before exams. Furthermore, generic language models frequently hallucinate facts or fail to reference course-specific syllabi and instructor materials.

**Mnemo AI** solves this problem by providing a locally runnable, source-grounded academic study platform. Using **Retrieval-Augmented Generation (RAG)**, students can upload their actual PDF, DOCX, PPTX, and TXT course documents, query them conversationally, and receive verifiable answers supported by explicit page, slide, and chunk citations. Beyond question-answering, Mnemo AI generates structured summaries, interactive study flashcards, self-scoring practice quizzes, and logs student progress to quantify topic mastery.

---

## 2. Key Features

- **Document Processing Pipeline**: Page-, slide-, and section-aware text extraction for PDF, DOCX, PPTX, and TXT files with overlap that preserves word boundaries. PowerPoint slide text, titles, and table cells retain slide citations; embedded images and diagrams are not OCR-processed.
- **True Retrieval-Augmented Generation (RAG)**: Batches document and query embeddings with local `nomic-embed-text` by default, indexes them in **ChromaDB**, and provides cosine-similarity retrieval with threshold filtering.
- **Provider-Selectable AI**: Uses local **Ollama** models (`qwen2.5:3b` and `nomic-embed-text`) by default for chat, summaries, flashcards, quizzes, and embeddings; **Google Gemini** is an optional cloud provider.
- **Honest Insufficient Context Guardrail**: Clearly notifies the student when uploaded materials lack sufficient evidence rather than inventing answers.
- **AI Summary Generator**: Produces executive, detailed, key-concept, and revision-note summaries.
- **Interactive Flashcards**: Active recall study board with 3D flip cards, shuffle, mastery tracking (*Known* vs *Review*), and deck creation.
- **Self-Scoring Quizzes**: Multiple-choice and true/false exam generation with server-side grading, detailed answer explanations, and attempt history.
- **Passage Highlights & Bookmarks**: Text-based passage saving with custom notes, colors, and direct deep links to the document reader.
- **Progress Dashboard**: Real database analytics rendered with **Recharts**, calculating focus hours, quiz score averages, flashcard retention, and topic mastery percentages.
- **Pomodoro Study Timer**: Timestamp-based focus timer immune to tab sleep, component rerenders, and route changes, automatically logging completed study hours to PostgreSQL.
- **Academic To-Do Planner**: Task manager with deadlines, priority tags, subject associations, and overdue alerts.
- **Light & Dark Mode**: Persistent theme toggle adhering to academic reading contrast standards.

---

## 3. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, JavaScript, Vite, React Router v7, Recharts, Lucide Icons |
| **Backend API** | Python 3.12+, FastAPI, Pydantic v2, Uvicorn, Python-Multipart |
| **Relational Database** | PostgreSQL (default) / SQLite (automatic local fallback), SQLAlchemy 2.0 |
| **Vector Database** | ChromaDB (persistent local cosine vector storage) |
| **AI & Embeddings** | Local Ollama (`qwen2.5:3b`, `nomic-embed-text`) by default; optional Google Gemini API |
| **Document Processing** | PyPDF, python-docx, python-pptx |
| **Testing** | Pytest, HTTPX |

---

## 4. System Architecture & RAG Pipeline

```mermaid
flowchart TD
    subgraph Client ["Frontend (React 19 + Vite)"]
        UI["Academic Dashboard & 13 Specialized Pages"]
        APIClient["API Service Layer (services/api.js)"]
    end

    subgraph Server ["FastAPI Backend (port 8000)"]
        Routes["37 REST API Endpoints"]
        DocService["Document Extraction (PDF/DOCX/PPTX/TXT)"]
        Chunker["Sentence-Boundary Text Chunker"]
        RAG["RAG Orchestrator"]
        AIProvider["Ollama (local) or Gemini (optional)"]
    end

    subgraph Storage ["Persistent Data Stores"]
        Chroma[("ChromaDB Vector Store\n(embeddings & metadata)")]
        PG[("PostgreSQL / SQLite\n(17 relational tables)")]
        Uploads["Local Disk Storage (/uploads)"]
    end

    UI --> APIClient
    APIClient --> Routes
    Routes --> DocService
    Routes --> RAG
    Routes --> PG

    DocService --> Uploads
    DocService --> Chunker
    Chunker --> Chroma
    Chunker --> PG

    RAG --> Chroma
    RAG --> AIProvider
    AIProvider --> RAG
```

### The RAG Workflow Explained
1. **Upload & Extract**: The user uploads a course document. `pypdf` extracts text while tracking page numbers (1-indexed); `python-docx` extracts paragraphs while preserving section headers; `python-pptx` extracts slide text and table cells while tracking slide numbers.
2. **Chunking**: Extracted pages and document sections are partitioned into overlapping chunks (800 characters, 150-character overlap) at natural boundaries without splitting words.
3. **Vectorization**: Chunks are embedded in batches of up to 100 using the configured provider (`nomic-embed-text` with Ollama by default, or Gemini embeddings) and stored in ChromaDB along with source metadata. Relational chunk records are simultaneously saved in PostgreSQL or local SQLite.
4. **Query Embedding & Retrieval**: When the student asks a question, the query is vectorized and ChromaDB executes a cosine-similarity search. Chunks scoring below the similarity threshold (0.35) are filtered out.
5. **Context Assembly & Grounding**: Retrieved chunks are assembled into a structured reference context. The selected AI provider is instructed to answer exclusively using the supplied evidence and to append exact chunk identifiers.
6. **Citation Verification**: The backend validates returned citations against retrieved chunk IDs; it does not invent citations when the model omits them.

Legacy ChromaDB chunks without current embedding metadata are re-embedded from their stored text on the first RAG query after upgrading. Ollama mode needs no API key; indexing and retrieval report an error if Ollama or the configured embedding model is unavailable. Gemini mode requires a valid `GEMINI_API_KEY`.

---

## 5. Relational vs. Vector Storage Division

| Data Type | Storage Engine | Purpose |
|---|---|---|
| Users, Subjects, Topics, Tasks, Study Sessions, Quiz Questions & Scores | **PostgreSQL** | Strict referential integrity, relational joins, ACID transactions, and aggregated progress statistics. |
| Chunk Embeddings & Dense Vectors | **ChromaDB** | High-dimensional nearest-neighbor semantic search (HNSW index with cosine distance). |
| Raw Upload Files | **Local Disk (`/uploads`)** | Direct binary storage preventing database bloat. |

---

## 6. Project Structure

```
Mnemo AI/
├── backend/
│   ├── app/
│   │   ├── api/routes/          # 37 REST API endpoints
│   │   │   ├── health.py        # System health & readiness checks
│   │   │   ├── subjects.py      # Course subjects & topics
│   │   │   ├── documents.py     # Upload, chunking, and deletion
│   │   │   ├── chat.py          # Grounded RAG conversation
│   │   │   ├── summaries.py     # AI summary generation
│   │   │   ├── flashcards.py    # Decks & active recall
│   │   │   ├── quizzes.py       # Practice exam grading
│   │   │   └── study.py         # Highlights, planner, sessions, progress
│   │   ├── core/
│   │   │   └── config.py        # Settings via pydantic-settings
│   │   ├── db/
│   │   │   ├── database.py      # Engine, sessionmaker, fallback
│   │   │   ├── models.py        # 17 SQLAlchemy 2.0 ORM models
│   │   │   └── init_db.py       # Automated table generator
│   │   ├── schemas/             # Pydantic v2 validation models
│   │   └── services/            # Core business & AI logic
│   │       ├── document_service.py
│   │       ├── embedding_service.py
│   │       ├── retrieval_service.py
│   │       ├── ai_content_service.py
│   │       └── rag_service.py
│   ├── tests/                   # Automated pytest suite (11 test cases)
│   ├── requirements.txt         # Pinned Python dependencies
│   ├── .env.example             # Backend environment template
│   └── .env                     # Local backend configuration
├── frontend/
│   ├── src/
│   │   ├── context/AppContext.jsx # Theme, toasts, and real-time health
│   │   ├── layouts/             # Responsive sidebar & topbar
│   │   ├── pages/               # 13 academic study pages
│   │   ├── services/api.js      # Centralized HTTP API client
│   │   ├── styles/theme.css     # CSS custom property tokens
│   │   ├── App.jsx              # Router & layout wiring
│   │   └── main.jsx
│   ├── package.json
│   ├── .env.example
│   └── .env
├── .gitignore
└── README.md
```

---

## 7. Windows PowerShell Setup & Run Instructions

### Step 1: Open Terminal & Verify Prerequisites
Ensure **Python 3.12+** and **Node.js (v18+)** are installed on Windows:
```powershell
python --version
node -v
npm -v
```

### Step 2: Configure the AI Provider
From the project root, copy the backend environment template:
```powershell
Set-Location .\backend
Copy-Item .env.example .env
```
The default configuration uses local Ollama. Ensure these settings are present in `backend/.env`:
```ini
AI_PROVIDER=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=qwen2.5:3b
OLLAMA_EMBEDDING_MODEL=nomic-embed-text
```
Install Ollama, then download the models once (the first download needs internet):
```powershell
ollama pull qwen2.5:3b
ollama pull nomic-embed-text
```
To use Gemini instead, set `AI_PROVIDER=gemini` and configure `GEMINI_API_KEY` in `backend/.env`.

### Step 3: Start the FastAPI Backend
Keep the terminal in `backend/` and create the Python environment:
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

The interactive API documentation will be available at:  
👉 **http://127.0.0.1:8000/docs**

### Step 4: Start the React Frontend
Open a **second terminal** at the project root:
```powershell
Set-Location .\frontend
npm install
npm run dev
```
This keeps the normal website workflow available at:
👉 **http://localhost:5173**

---

## Windows Desktop Development Shell

The Electron shell starts the FastAPI backend and frontend automatically, checks Ollama readiness, and stops its child processes when the window closes. The same project remains available in a browser using the web steps above.

From `frontend/`, install dependencies once:
```powershell
npm install
```

Development desktop mode:
```powershell
npm run desktop:dev
```

Production-style local desktop mode:
```powershell
npm run build
npm run desktop
```

Build a Windows installer with:
```powershell
npm run dist:win
```

The installer includes the app and Ollama installer, but not the model weights. Install Ollama and download both models before going offline; afterward the desktop app can run its AI features locally without an internet connection. The app's **Settings → Models** controls can install missing models.

## 8. Running the Automated Test Suite

The test suite validates text extraction, overlap-safe chunking, page and slide preservation, semantic embedding behavior, citation validation, backend quiz scoring, and API health:
```powershell
Set-Location .\backend
.\.venv\Scripts\pytest.exe -v
```

### Verify PowerPoint support manually
1. Start the backend and frontend using the commands above.
2. Open **Documents → Upload Document** and select a `.pptx` file under the configured upload-size limit.
3. Confirm processing completes and the source card shows the slide count.
4. Open **Read** to verify slide numbers, titles, and extracted text; ask a question in **Ask AI** to check slide-aware citations.

---

## 9. Troubleshooting Guide

| Issue | Cause | Solution |
|---|---|---|
| **"Could not connect to Python backend"** | FastAPI server is not running on port 8000. | Open a terminal, run `uvicorn app.main:app --reload --port 8000`. |
| **"password authentication failed for user postgres"** | Local PostgreSQL password differs from default. | Set your PostgreSQL password in `backend/.env`. Note: The system automatically falls back to SQLite so you can continue studying without disruption! |
| **Ollama or Qwen is not ready** | Ollama is not running or `qwen2.5:3b` / `nomic-embed-text` is missing. | Start Ollama and run `ollama pull qwen2.5:3b` and `ollama pull nomic-embed-text`; confirm readiness in **Settings → Run Diagnostics**. |
| **"GEMINI_API_KEY is not configured"** | Gemini was selected without an API key. | For local use, set `AI_PROVIDER=ollama`; otherwise add a valid key to `backend/.env`. |
| **Document processing fails during embedding** | The selected embedding provider or model is unavailable. | In Ollama mode, start Ollama and install `nomic-embed-text`. In Gemini mode, verify `GEMINI_API_KEY` and `EMBEDDING_MODEL`. |
| **"This PDF appears to be a scanned image"** | PDF has no selectable text layer. | Use native digital PDFs or export from Word/PowerPoint. Scanned image documents require OCR pre-processing. |
