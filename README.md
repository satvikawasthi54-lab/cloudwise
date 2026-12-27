# CloudWise

## 1. Project overview

- **Project name:** CloudWise
- **Name:** `[YOUR FULL NAME]`
- **University roll number:** `2500321540163`
- **Problem chosen:** Problem 2 — CloudWise (A service-model and cost advisor)
- **Summary (15 words or fewer):** Recommends cloud service and deployment models, simulates elastic scaling, and compares ABES Cloud costs.

---

## 2. System parameters

All system parameters and the entire fictional **ABES Cloud rate card** live in a single config file so they are easy to inspect and update live during the viva:

- **Config file:** [`src/config/cloudParams.ts`](src/config/cloudParams.ts)
- **Recommendation rules & thresholds:** [`src/config/recommendationRules.ts`](src/config/recommendationRules.ts) (displayed verbatim on `/how-we-decide`)

| Parameter | Value | Config Key |
| --- | --- | --- |
| Target utilisation | `70%` (`0.70`) per instance | `SYSTEM_PARAMS.targetUtilisation` |
| Minimum instances | `1`, at every hour | `SYSTEM_PARAMS.minInstances` |
| Scale-up delay | `1` hour (new instances serve traffic from the next hour) | `SYSTEM_PARAMS.scaleUpDelayHours` |
| Billing month | `30` days (`720` hours) | `SYSTEM_PARAMS.daysPerMonth` / `hoursPerMonth` |
| Reserved IaaS discount | `40%` off, billed for all `720` hours | `SYSTEM_PARAMS.reservedDiscountRate` |
| On-premise amortization | `36` months (+ ₹3,000/mo upkeep per server) | `SYSTEM_PARAMS.onPremAmortizeMonths` |

Core scaling formula:

```text
Instances needed in an hour = ceiling(requests per second ÷ (instance capacity × target utilisation))
never below minimum instances (1).
```

---

## 3. Technical architecture

![CloudWise Architecture Diagram](docs/architecture.svg)

*(Need a PNG/PDF for the submission form? Open [`docs/architecture.svg`](docs/architecture.svg) in your browser and Print → Save as PDF, or export it as PNG with Edge/Chrome.)*

| Layer | Where it runs | Service model | Why chosen |
| --- | --- | --- | --- |
| **Frontend (UI)** | Vercel Hobby (Next.js App Router + Edge CDN) | **PaaS / Serverless** | Zero server management, automatic HTTPS, global static/SSR delivery, instant Git deploys |
| **Backend (API)** | Vercel Serverless Functions (`src/app/api/**` and `src/app/health/route.ts`) | **PaaS (Serverless FaaS)** | Scales automatically to zero when idle and scales out per request with no VM patching |
| **Database** | Neon Postgres or Supabase Postgres (via `DATABASE_URL`) | **SaaS / Managed DBaaS** | Durable cloud persistence for saved scenarios (`/scenario/{id}`) so the app stays fully stateless |
| **Object storage** | Not needed | — | Scenario PDFs are generated client-side in the browser using `jsPDF` |
| **Optional AI parser** | Hugging Face Inference API (`HF_API_TOKEN`) with local deterministic fallback | **SaaS** | Card-free plain-English workload autofill; gracefully falls back locally if no token is set |
| **Source control & CI** | GitHub (public repository) | **SaaS** | Steady commit history; Vercel reads commit SHA automatically for `GET /health` |

- **Stateless guarantee:** Zero user scenarios or session data are stored in server memory or on the local disk. Every saved scenario is stored in Postgres with an auto-created `scenarios` table (`JSONB` workload and estimate columns).
- **No secrets in repo:** All keys and connection strings are injected via environment variables. `.env.example` lists variable names only.

---

## 4. Proof of zero cost

| Service | Tier used | Card required? | Limits watched |
| --- | --- | --- | --- |
| Vercel Hobby | Free personal tier | **No** | ~100 GB bandwidth & 100k function calls/mo; pauses at limit, never billed |
| Neon Postgres (or Supabase Free) | Free tier | **No** | 1 GB storage / 100 compute-hours (Neon) or 500 MB (Supabase); open app every few days if using Supabase |
| GitHub | Free public repository | **No** | Unlimited public repos |
| Hugging Face Inference API (optional) | Free tier (optional) | **No** | No credit card; app works locally even if unset |

> **Confirmation:** No credit or debit card was entered on any platform, and no paid or pay-as-you-go plan or trial was started.

---

## 5. Scaling to 800 users

If all **800 students** open CloudWise at the exact same moment:

1. **What happens immediately:**
   - Static frontend pages (`/` and `/how-we-decide`) are cached on Vercel's Edge CDN and serve instantly.
   - Calculator interactions (`workload form`, charts, elasticity simulation, mixed-plan math, break-even chart, PDF export) run in each student's browser, so **typing and dragging sliders create zero backend load**.
   - Only `GET /health`, `POST /api/estimate`, `POST/GET /api/scenarios`, and `POST /api/parse-workload` invoke serverless functions.
2. **What fails first:**
   - **Database connection pool / cold start:** Each concurrent serverless instance opening a fresh Postgres connection to Neon/Supabase free tier can exhaust `max_connections` (or experience a 1–2s wake-up delay after Neon scales to zero).
   - **Optional Hugging Face rate limit:** If 800 users click "Autofill form" simultaneously, the free HF endpoint will return HTTP 429; CloudWise automatically falls back to the deterministic local parser so users are never blocked.
3. **How elasticity handles it:**
   - Vercel automatically scales serverless function instances horizontally to absorb concurrent API bursts, then scales back down to zero afterward.
   - Switching `DATABASE_URL` to a **pooled Postgres endpoint** (Neon PgBouncer `-pooler` URL or Supabase Transaction Pooler) lets hundreds of short-lived serverless invocations share a small pool of DB connections safely.
   - Adding short HTTP caching (`Cache-Control`) on immutable `GET /api/scenarios/{id}` responses shifts repeat share-link reads off Postgres to the CDN edge.

---

## 6. Setup and API

### Run locally

```bash
git clone <YOUR_PUBLIC_GITHUB_REPO_URL>
cd cloudwise
npm install
cp .env.example .env.local
# Fill in DATABASE_URL and STUDENT_ROLL_NO in .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Run the calculation engine unit tests (verifies exact Page 1 math):

```bash
npm run test:engine
```

### Environment variables (`.env.example`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | For saved scenarios | Neon Postgres or Supabase Postgres connection string |
| `STUDENT_ROLL_NO` | Yes | Reported in `GET /health` JSON |
| `GIT_COMMIT` | Optional | Overrides commit SHA in `GET /health` (auto-detected from Vercel/Git) |
| `HF_API_TOKEN` | Optional (AI bonus) | Free Hugging Face token for plain-English workload extraction |
| `HF_MODEL_ID` | Optional | Defaults to `Qwen/Qwen2.5-7B-Instruct` |

### API endpoints

#### `GET /health` (mandatory)
Returns deployment identity JSON:
```json
{ "roll_no": "2300320100147", "problem": 2, "commit": "a1b2c3d" }
```

#### `POST /api/estimate`
Accepts a workload JSON payload and returns the complete 30-day cost breakdown, recommendation, elasticity simulation (with SLA breach hours), auto-optimized mixed plan, and on-premise break-even series.

Example request:
```bash
curl -X POST http://localhost:3000/api/estimate \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Campus Food Delivery App",
    "users": 800,
    "trafficCurve": [45,25,15,10,12,20,35,70,120,110,140,280,520,460,190,120,150,260,490,680,740,510,240,95],
    "storageGb": 250,
    "dataOutGb": 650,
    "osControlNeeded": false,
    "dataOnCampus": false,
    "sharedCommunity": false
  }'
```

Optional request fields:
- `breakEvenMonths` (integer `12..120`, default `48`)
- `simulatorTarget` (`"small" | "medium" | "large" | "paas"`)

Returns `400 Bad Request` with clear `details[]` if validation fails (e.g., `trafficCurve` does not have exactly 24 non-negative numbers).

#### `GET /api/scenarios`
Lists up to 50 saved scenarios from Postgres (ordered newest first).

#### `POST /api/scenarios`
Validates the workload JSON, recomputes costs server-side, saves to Postgres, and returns:
```json
{ "id": "Ab12Cd34", "url": "/scenario/Ab12Cd34", "scenario": { ... } }
```

#### `GET /api/scenarios/{id}`
Returns the saved scenario JSON (`404` if missing, `400` if invalid ID format).

#### `DELETE /api/scenarios/{id}`
Deletes a saved scenario by ID.

#### `POST /api/parse-workload` *(Optional AI bonus)*
Accepts `{ "description": "plain English workload description" }` and returns `{ "workload": { ... }, "provider": "huggingface" | "local-parser", "explanation": "..." }`.

---

## 7. Important links

- **Live demo (frontend):** https://cloudwise-virid.vercel.app
- **Health endpoint:** https://cloudwise-virid.vercel.app/health
- **Public GitHub repository:** https://github.com/satvikawasthi54-lab/cloudwise
- **Demo video (2–3 min, unlisted):** `[PASTE YOUTUBE / DRIVE URL HERE]`

---

## 8. Declaration

This work is my own individual submission for **Cloud Hackathon 2026 (Problem 2: CloudWise)**, and I can explain every file, formula, and design decision and make a live change during the viva.

- **AI tools used:** `[e.g., Antigravity / AI coding assistant used to scaffold Next.js UI components, Recharts visualizations, unit tests, and documentation; all business logic, formulas, and configuration verified manually.]`
