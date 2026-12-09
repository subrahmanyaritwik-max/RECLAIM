# RECLAIM AI — Lost Something? Let's Bring It Back.

RECLAIM AI is a full-stack, AI-powered Lost & Found investigation platform built for university campuses.

## Architecture

- **`project/`**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Drizzle ORM (Neon PostgreSQL + `pgvector`), Better Auth, and Cloudinary image storage.
- **`ai-service/`**: Python FastAPI + LangGraph service running CLIP (`openai/clip-vit-base-patch32`), Sentence Transformers (`sentence-transformers/all-MiniLM-L6-v2`), multi-signal evidence scoring, and a 3-agent LangGraph investigation workflow.

## Local Setup

### 1. Environment Variables
Copy `.env.example` to `.env.local` in `project/` and `.env.example` to `.env` in `ai-service/`, then fill in:
- `DATABASE_URL` (Neon PostgreSQL connection string)
- `BETTER_AUTH_SECRET`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `AI_SERVICE_API_KEY` (matching secret in both `project/.env.local` and `ai-service/.env`)
- Optional `HF_TOKEN`, `OPENAI_API_KEY`, or `GEMINI_API_KEY`

### 2. Database Setup & Demo Seed
```bash
cd project
npm install
npm run db:push
npm run db:seed
```

### 3. Start the Python AI Service
```bash
cd ai-service
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 4. Start Next.js Frontend & Backend
```bash
cd project
npm run dev
```
Open `http://localhost:3000`.

## Hackathon Demo Scenario (Backpack Recovery)

1. Sign in as **Student Owner** (`student@reclaim.demo` / `ReclaimDemo2026!`) or register a new student account.
2. Go to **Report Lost** (`/report-lost`), upload a photo of a black backpack, enter description & private verification clue (e.g. *"Contains an Intro to Algorithms textbook and a red USB drive"*), and submit.
3. Sign in as **Finder** (`finder@reclaim.demo` / `ReclaimDemo2026!`), go to **Report Found** (`/report-found`), upload the found backpack photo, enter location & private clue, and submit.
4. RECLAIM AI runs Cloudinary upload -> CLIP visual fingerprinting -> Sentence-Transformer semantic matching -> weighted 6-signal scoring -> LangGraph 3-agent investigation.
5. Open **AI Matches** (`/matches`) -> **Open AI investigation** (`/matches/[id]`) to view the Visual Fingerprint, Campus Proximity, and 3-Agent LangGraph trace.
6. Sign back in as the **Student Owner**, click **Start Ownership Claim** -> answer the private verification questions -> **Ownership Verification Agent** evaluates the answers without revealing secrets.
7. Both parties confirm handover on `/claims/[id]` -> item status transitions to **Recovered** and a permanent `recovery_records` entry is created.
8. Sign in as **Staff Admin** (`admin@reclaim.demo` / `ReclaimDemo2026!`) to view `/admin` moderation, disputes, and audit logs.
