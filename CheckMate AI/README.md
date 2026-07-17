# Hallucination Detection in Large Language Models

A production-ready full-stack web application designed to detect and flag hallucinations in LLM-generated responses. It uses a combination of **Confidence Scoring** (via entropy estimation) and **Retrieval-Augmented Verification (RAG)** against a local knowledge base.

## 🚀 Features

- **Confidence Scoring:** Analyzes the uncertainty of an LLM's response using multi-sample entropy estimation. High entropy implies higher hallucination risk.
- **RAG Verification:** Embeds your knowledge base documents using Sentence Transformers and indexes them with FAISS. Cross-references LLM responses against these trusted facts.
- **Claim Extraction:** Automatically extracts verifiable factual claims from responses and determines if they are supported or contradicted by the knowledge base.
- **Beautiful UI:** A responsive, dark-mode, glassmorphic React frontend built with Vite and Tailwind CSS.
- **Knowledge Base Management:** Upload PDF, DOCX, or TXT files to build a local vector database for grounding the LLM.

## 🛠️ Technology Stack

**Backend**
- Python 3.11
- FastAPI & Uvicorn
- SQLite & SQLAlchemy (Async)
- OpenAI GPT (via LangChain & official SDK)
- Sentence Transformers & FAISS-CPU for RAG
- Pydantic for Validation

**Frontend**
- React 18 & Vite
- TypeScript
- Tailwind CSS (Custom Dark Theme)
- Framer Motion for Animations
- Recharts for Dashboards
- TanStack Query & Axios

## 📦 Setup & Installation

### 1. Prerequisites
- Python 3.11+
- Node.js 18+
- An OpenAI API Key (or a compatible local LLM)

### 2. Backend Setup
1. Open a terminal in the project root.
2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   # Windows:
   venv\Scripts\activate
   # macOS/Linux:
   source venv/bin/activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Copy the environment variables template and add your API key:
   ```bash
   cp .env.example .env
   # Edit .env to set your OPENAI_API_KEY
   ```
5. Start the FastAPI server:
   ```bash
   uvicorn backend.main:app --reload
   ```
   *The backend will be available at `http://localhost:8000`. API docs at `http://localhost:8000/docs`.*

### 3. Frontend Setup
1. Open a new terminal in the `frontend` directory.
2. Install Node dependencies:
   ```bash
   npm install
   ```
3. Start the Vite dev server:
   ```bash
   npm run dev
   ```
   *The frontend will be available at `http://localhost:5173`.*

## 🧠 How It Works

1. **Input:** The user submits a prompt and the LLM's response to the application.
2. **Analysis Pipeline:**
   - **Step 1 (Claim Extraction):** The backend uses an LLM to extract verifiable facts from the text.
   - **Step 2 (Confidence):** It samples multiple diverse responses from the LLM at high temperature and calculates variance (entropy). High variance = Low confidence.
   - **Step 3 (RAG Verification):** It searches the local FAISS vector index for documents semantically similar to the response.
   - **Step 4 (Cross-Check):** It checks the extracted claims against the retrieved evidence.
3. **Verdict:** A final heuristic fuses the confidence score and RAG similarity to categorize the hallucination risk as `LOW`, `MEDIUM`, or `HIGH`.

## 📂 Project Structure

```text
hallucination-detector/
├── backend/
│   ├── api/          # FastAPI routers (analyze, history, knowledge_base)
│   ├── core/         # Config, logging
│   ├── database/     # SQLAlchemy engine, init_db
│   ├── models/       # ORM models and Pydantic schemas
│   ├── services/     # Business logic (LLM, RAG, Detector)
│   ├── tests/        # Pytest unit tests
│   └── main.py       # FastAPI application entry point
├── frontend/
│   ├── src/
│   │   ├── components/ # Reusable UI components
│   │   ├── pages/      # Route pages (Dashboard, History, etc.)
│   │   ├── services/   # Axios API client
│   │   ├── types/      # TypeScript interfaces
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── index.html
│   ├── tailwind.config.js
│   └── vite.config.ts
├── data/             # SQLite database and FAISS index
├── logs/             # Application logs
├── .env.example
├── pytest.ini
├── requirements.txt
└── README.md
```

## 📜 License
MIT License
