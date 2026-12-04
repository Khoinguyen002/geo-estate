# Geo-Estate

**Full-Stack AI, Hybrid RAG & GIS Real Estate Platform** built as a `pnpm` TypeScript & Python monorepo with **Next.js**, **React 19 + Vite**, **Node.js (Express)**, **Python (FastAPI)**, and **PostgreSQL 16 (`pgvector` + `PostGIS` + `tsvector`)**.

Geo-Estate combines hybrid semantic/lexical/spatial search, an LLM tool-calling AI Consultant with SSE streaming, automated listing NLP/computer-vision inspection, 3-tier RBAC with human moderation workflows, and a quantitative AI evaluation dashboard.

---

## Architecture

```text
geo-estate/
├── apps/
│   ├── web-client/         # Next.js 14 Buyer & Seller Portal (search, interactive PostGIS map, AI Consultant drawer)
│   ├── web-admin/          # React 19 + Vite Admin Portal (moderation approval workflows, AI Listing Studio, Benchmark Dashboard)
│   ├── server-core/        # Node.js + Express API (JWT/RBAC, Hybrid RAG search, LLM tool calling, PostGIS, Sharp CV)
│   └── server-ai/          # Python + FastAPI service (scikit-learn AI evaluation & benchmark metrics store)
├── packages/
│   ├── shared-types/       # Shared TypeScript domain contracts & role enums
│   └── e2e/                # Playwright end-to-end test suite (auth/RBAC, moderation, spatial map, live AI flows)
├── scripts/
│   ├── benchmark/          # Ground-truth datasets & quantitative evaluation runner (F1, Accuracy, NDCG@5, MRR, latency)
│   └── seed_*.py           # PostgreSQL, PostGIS POI, and vector embedding seeders
├── docker/                 # PostgreSQL 16 (PostGIS + pgvector) Dockerfile, init schema, and SQL migrations
└── infra/                  # Nginx reverse-proxy templates & setup script
```

---

## Key Capabilities

### 1. Hybrid RAG Search & Spatial Ranking
- Combines **1024-dimensional dense vector embeddings (`pgvector`)**, **PostgreSQL `tsvector` lexical search** (with Vietnamese unaccent normalization), and **PostGIS spatial scoring (`ST_Distance` + exponential distance decay)** in a single ranking pipeline.
- Supports complex real-estate queries: multi-category POI proximity (schools, hospitals, markets, malls, parks, transit), specific landmark lookup, exclusions/negations, price tolerance curves, and legal-status filtering.

### 2. AI Consultant Agent (Tool Calling + SSE Streaming)
- LLM agent powered by OpenRouter function calling (`search_listings`, `get_market_statistics`, `get_listing_details`, `compare_listings`) grounded strictly in database records and real POI distances.
- Implements **Server-Sent Events (SSE)** streaming with periodic heartbeats and fast synthesis fallback to keep the UI responsive under model latency.

### 3. Authentication, 3-Tier RBAC & Human Moderation Workflow
- JWT Bearer authentication (`jsonwebtoken` + `bcryptjs`) with role-based authorization middleware (`ADMIN`, `SELLER`, `END_USER`).
- End-to-end listing lifecycle and human-in-the-loop admin moderation state machine (`DRAFT`, `PENDING`, `PUBLISHED`, `REJECTED` with structured `rejection_reason` tracking, `HIDDEN`, `SOLD`).

### 4. NLP Extraction & Computer Vision Quality Auditing
- **NLP Listing Studio:** Extracts structured property fields (price, area, district, legal status, direction, bedrooms) from raw Vietnamese listing text and generates polished listing copy.
- **Image Quality & Deduplication:** Uses native C++ `sharp` (`libvips`) for Laplacian-variance blur scoring and 64-bit dHash duplicate detection alongside vision-model auditing for room classification and spam/ad filtering.

### 5. Quantitative AI Evaluation & Observability (`server-ai`)
- Companion **Python + FastAPI + `scikit-learn`** metrics service measuring **F1-score, Top-1 Accuracy, Confusion Matrix, NDCG@5, MRR, and RAG latency**, visualized in the Admin `AiBenchmarkDashboard`.

### 6. End-to-End Verification (`packages/e2e`)
- Multi-role **Playwright** suites covering smoke healthchecks, authentication & RBAC boundaries (`01_auth_rbac`), seller lifecycle (`02_seller_lifecycle`), admin moderation (`03_admin_moderation`), cross-role workflows (`04_multi_role_e2e`), PostGIS spatial maps (`05_buyer_map_spatial`), live AI flows (`06_live_ai_flows`), responsive stress testing, and 11 smart search scenarios (`09_smart_search_scenarios_e2e`).

---

## Tech Stack

- **Frontend:** Next.js 14, React 19, TypeScript, Vite, Tailwind CSS, Leaflet, Lucide Icons
- **Core Backend:** Node.js, Express, TypeScript, JWT, `bcryptjs`, `sharp`, OpenRouter API
- **AI Metrics Service:** Python, FastAPI, Uvicorn, Pydantic, `scikit-learn`, NumPy, OpenCV, `psycopg2`
- **Database & Spatial/Vector:** PostgreSQL 16, `pgvector`, `PostGIS`, `tsvector` + `unaccent`
- **Infrastructure & QA:** Docker Compose, Nginx, PM2, Playwright E2E, `pnpm` Workspaces

---

## Local Development

### Prerequisites
- Node.js >= 20 & `pnpm` >= 9
- Python >= 3.10
- Docker (for PostgreSQL 16 + PostGIS + `pgvector`)

### 1. Configure Environment
```bash
cp .env.example .env
# Update JWT_SECRET, DATABASE_URL, and OPENROUTER_API_KEY in .env
```

### 2. Start PostgreSQL (`PostGIS` + `pgvector`)
```bash
docker compose up -d
```

### 3. Install Dependencies
```bash
pnpm install

cd apps/server-ai
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cd ../..
```

### 4. Seed Data & Run Services
```bash
# Seed sample users, POIs, listings, and embeddings
python3 scripts/seed_all.py

# Start all services (server-core :5001, server-ai :8000, web-client :3000, web-admin :3001)
pnpm dev
```

### 5. Run Benchmarks & Playwright E2E Tests
```bash
# Run quantitative AI benchmark suite
python3 scripts/benchmark/eval_all.py

# Run Playwright E2E suite
pnpm --filter @geo-estate/e2e test:e2e
```

---

## License

[MIT](./LICENSE)
