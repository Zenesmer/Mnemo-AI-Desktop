# Mnemo-AI
Mnemo AI is an AI-powered study assistant inspired by NotebookLM, designed to make learning smarter and more organized through document-based RAG chat, AI summaries, quizzes, flashcards, mind maps, progress tracking, and personalized study planning.

# Mnemo AI — Interactive Academic AI Study Partner

> **CSE 299 Junior Design Project**  
> *Turn Your Course Materials into an Interactive Study Partner.*

---

## 1. Project Introduction & Problem Statement

University students regularly accumulate hundreds of pages of lecture slides, textbook readings, and research papers across diverse subjects. Traditional study methods often lead to passive reading, cognitive fatigue, and difficulty testing retention before exams. Furthermore, generic language models frequently hallucinate facts or fail to reference course-specific syllabi and instructor materials.

**Mnemo AI** solves this problem by providing a locally runnable, source-grounded academic study platform. Using **Retrieval-Augmented Generation (RAG)**, students can upload their actual PDF, DOCX, and TXT course documents, query them conversationally, and receive verifiable answers supported by explicit page and chunk citations. Beyond question-answering, Mnemo AI generates structured summaries, interactive study flashcards, self-scoring practice quizzes, and logs student progress to quantify topic mastery.

---

## 2. Key Features

- **Document Processing Pipeline**: Page- and section-aware text extraction for PDF, DOCX, and TXT files with overlap that preserves word boundaries.
- **True Retrieval-Augmented Generation (RAG)**: Batches document and query embeddings with `gemini-embedding-001`, indexes them in **ChromaDB**, and provides cosine-similarity retrieval with threshold filtering.
- **Source-Grounded AI Assistant**: Integrates **Google Gemini 2.5 Flash** with strict anti-hallucination guardrails, verifiable page citations, and multiple study modes (*Standard*, *Explain Simply*, *Step-by-Step*, *With Examples*).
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
| **AI & Embeddings** | Google Gemini API (`gemini-2.5-flash` & `gemini-embedding-001`) via `google-genai` SDK |
| **Document Processing** | PyPDF, python-docx |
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
        DocService["Document Extraction (PDF/DOCX/TXT)"]
        Chunker["Sentence-Boundary Text Chunker"]
        RAG["RAG Orchestrator"]
        Gemini["Google Gemini Client"]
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
    RAG --> Gemini
    Gemini --> RAG
```

### The RAG Workflow Explained
1. **Upload & Extract**: The user uploads a course document. `pypdf` extracts text while tracking page numbers (1-indexed); `python-docx` extracts paragraphs while preserving section headers.
2. **Chunking**: Extracted pages and document sections are partitioned into overlapping chunks (800 characters, 150-character overlap) at natural boundaries without splitting words.
3. **Vectorization**: Chunks are embedded in batches of up to 100 using `gemini-embedding-001` at 768 dimensions and stored in ChromaDB along with source metadata. Relational chunk records are simultaneously saved in PostgreSQL.
4. **Query Embedding & Retrieval**: When the student asks a question, the query is vectorized and ChromaDB executes a cosine-similarity search. Chunks scoring below the similarity threshold (0.35) are filtered out.
5. **Context Assembly & Grounding**: Retrieved chunks are assembled into a structured reference context. Gemini is instructed via system rules to answer exclusively using the supplied evidence and to append exact chunk identifiers.
6. **Citation Verification**: The backend validates returned citations against retrieved chunk IDs; it does not invent citations when the model omits them.

Legacy ChromaDB chunks without current embedding metadata are re-embedded from their stored text on the first RAG query after upgrading. A valid `GEMINI_API_KEY` is required; indexing and retrieval now return explicit errors instead of creating non-semantic fallback vectors.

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
│   │       ├── gemini_service.py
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

### Step 2: Configure Environment Variables
In the `backend/` directory, create or edit `.env`:
```powershell
cd "c:\Users\hp\OneDrive\Desktop\STUDY MATERIALS\CSE299\Mnemo AI\backend"
copy .env.example .env
```
Open `backend/.env` and configure:
```ini
# PostgreSQL (or keep default for automatic SQLite fallback)
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/mnemo_ai
SQLITE_FALLBACK=True

# Google Gemini API Key (Get free key from https://aistudio.google.com/)
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
EMBEDDING_MODEL=gemini-embedding-001
```

### Step 3: Start the FastAPI Backend
Open a **first terminal** in VS Code:
```powershell
cd "c:\Users\hp\OneDrive\Desktop\STUDY MATERIALS\CSE299\Mnemo AI\backend"
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```
> *(Alternative without activating)*:  
> `.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000`

The interactive API documentation will be available at:  
👉 **http://127.0.0.1:8000/docs**

### Step 4: Start the React Frontend
Open a **second terminal** in VS Code:
```powershell
cd "c:\Users\hp\OneDrive\Desktop\STUDY MATERIALS\CSE299\Mnemo AI\frontend"
npm run dev
```
Open your browser and navigate to:  
👉 **http://localhost:5173**

---

## 8. Running the Automated Test Suite

The test suite validates text extraction, overlap-safe chunking, page and heading preservation, semantic embedding behavior, citation validation, backend quiz scoring, and API health:
```powershell
cd "c:\Users\hp\OneDrive\Desktop\STUDY MATERIALS\CSE299\Mnemo AI\backend"
.\.venv\Scripts\pytest.exe -v
```

---

## 9. Troubleshooting Guide

| Issue | Cause | Solution |
|---|---|---|
| **"Could not connect to Python backend"** | FastAPI server is not running on port 8000. | Open a terminal, run `uvicorn app.main:app --reload --port 8000`. |
| **"password authentication failed for user postgres"** | Local PostgreSQL password differs from default. | Set your PostgreSQL password in `backend/.env`. Note: The system automatically falls back to SQLite so you can continue studying without disruption! |
| **"GEMINI_API_KEY is not configured"** | The API key placeholder is still in `.env`. | Obtain a free key from Google AI Studio and paste it into `backend/.env` under `GEMINI_API_KEY`. |
| **Document processing fails during embedding** | The key is missing/invalid, or `EMBEDDING_MODEL` names an unavailable model. | Set `GEMINI_API_KEY` and use `EMBEDDING_MODEL=gemini-embedding-001`; the error is now shown instead of silently storing non-semantic vectors. |
| **"This PDF appears to be a scanned image"** | PDF has no selectable text layer. | Use native digital PDFs or export from Word/PowerPoint. Scanned image documents require OCR pre-processing. |
