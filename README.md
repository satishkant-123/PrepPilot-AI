# PrepPilot AI

PrepPilot AI is a full-stack resume analysis and interview preparation platform built with **MongoDB, Express 5, React 19, Node.js 24, Tailwind CSS v4**, and **Google Gemini AI (`@google/genai`)**. It is designed with a clean, minimal interface supporting Light & Dark Mode and is deployed as a **single Docker-based Render Web Service** backed by MongoDB Atlas.

**Live Demo:** https://preppilot-ai-yzhc.onrender.com  
*(Note: Free-tier Render services sleep after inactivity, so the first request may take ~30–60 seconds to wake up.)*

---

## Features

- **Light & Dark Mode:** Defaults to Light Mode with a Sun/Moon toggle in the header/sidebar (`ThemeContext`, CSS variables, external `theme-init.js` keeping Helmet `script-src 'self'` strict). Only the `"light"`/`"dark"` preference (`preppilot_theme`) is stored in `localStorage`; auth tokens remain strictly in HTTP-only cookies. Resume preview and PDF exports always stay white.
- **Account Authentication & Session Management:** Registration, login, logout (distinguishes invalid/expired JWT from `TokenBlacklist` DB write failures), HTTP-only `SameSite=Lax` JWT cookies (`Secure` in production), `bcryptjs` password hashing with 72 UTF-8 byte enforcement, `Cache-Control: no-store` on private responses, and `Origin`/`Referer` CSRF protection.
- **Resume PDF Upload & Parsing:** In-memory Multer upload (`.pdf` only, MIME + `%PDF-` magic-byte checks, 5 MB / 20-page / 15s limits), text extraction via `pdf-parse` v2, and graceful scanned/image-only PDF handling (OCR not enabled).
- **AI Interview Report Generation:** Structured JSON analysis powered by Google Gemini (`GEMINI_MODEL`, verified with `gemini-3.5-flash-lite`) and Zod v4 validation:
  - Target role & AI-generated match score estimate (explicitly labeled as an estimate, not a verified ATS score)
  - Score explanation, executive summary, candidate strengths
  - Matched skills, missing skills, and severity-ranked skill gaps (`Low` / `Medium` / `High`)
  - Technical & behavioral interview questions with interviewer intention and suggested answers
  - Day-by-day preparation roadmap with persistent task completion checkboxes
  - Actionable resume improvement recommendations
- **Report History Management:** Search, score filters, sorting, pagination, and confirmed deletion (cascading to linked tailored resumes).
- **AI Tailored Resume Builder & PDF Export:** Editable sections (`Contact`, `Summary`, `Technical Skills`, `Work Experience`, `Projects`, `Education`, `Certifications`, `Achievements`), local-only contact info (never sent to Gemini), `Modern` and `Classic` original A4 HTML/CSS templates, white-background sandboxed live preview, and Puppeteer PDF export with bounded concurrency (`maxConcurrent: 1`) and queue timeout expiry.
- **Privacy & AI Timeout Notes:** Raw PDF binaries are processed in memory and not saved; extracted resume text, job descriptions, and generated reports are stored in MongoDB under the user's account. Automated email/phone redaction is best-effort and limited — other personal details inside uploaded text may still be sent to Google Gemini. Client-side `abortSignal` timeout cancellation aborts the local HTTP request only and does not guarantee cancellation on Google's servers or avoidance of usage charges.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, React Router 7, Axios, Lucide React |
| **Backend** | Node.js 24, Express 5, Mongoose 9, Zod 4, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit`, `multer` |
| **AI & PDF** | `@google/genai` (`gemini-3.5-flash-lite`), `pdf-parse` v2, Puppeteer 26 (Chromium) |
| **Database & Hosting** | MongoDB Atlas (`preppilot_ai`), GitHub, Render (single Docker Web Service) |

---

## Architecture Diagram

```text
Browser (React 19 + Tailwind CSS v4)
   │  Same-origin HTTPS + HTTP-only JWT Cookie (SameSite=Lax)
   ▼
Single Render Web Service (Node 24 + Express 5 + Debian Chromium)
   ├── Static SPA: serves frontend/dist (/{*splat} catch-all)
   └── API (/api/*): Helmet, CORS, Origin Guard, Rate Limiters, Zod v4
         ├── /api/health       → Readiness probe (200 ok / 503 degraded)
         ├── /api/auth/*       → Register, login, logout (TTL blacklist), /me
         └── /api/interviews/* → PDF parse, Gemini analysis, CRUD, Resume Builder & PDF
                │                    │                    │
                ▼                    ▼                    ▼
         MongoDB Atlas       Google Gemini API    Headless Chromium
         (preppilot_ai)      (@google/genai)      (Puppeteer, A4 PDF)
```

---

## Sample Outputs

Generated synthetic sample PDFs (verified selectable text via `pdf-parse` v2):
- Modern template: `docs/samples/sample-modern-resume.pdf`
- Classic template: `docs/samples/sample-classic-resume.pdf`

*(Live UI screenshots were deferred because the sandboxed browser automation was canceled during final verification; see `FINAL_VERIFICATION_REPORT.md` for the manual visual checklist.)*

---

## Local Installation & Setup

### Prerequisites
- Node.js `24.x` (see `.nvmrc`)
- npm `11+`
- MongoDB Atlas URI and Google Gemini API key

### Steps

1. Copy environment templates (never commit real `.env` files):
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   ```

2. Configure `backend/.env` with your private credentials (see Environment Variables below).

3. Install dependencies:
   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   ```

4. Run locally:
   - **Development (two terminals with Vite proxy):**
     ```bash
     npm --prefix backend run dev     # http://localhost:3000
     npm --prefix frontend run dev    # http://localhost:5173
     ```
   - **Single-service production preview (one terminal):**
     ```bash
     npm --prefix frontend run build
     npm --prefix backend start       # http://localhost:3000
     ```

5. Run tests:
   ```bash
   npm --prefix backend test
   ```

---

## API Documentation

### Health
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `200` when MongoDB is connected, `503` when degraded |

### Authentication (`/api/auth`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create user account, set HTTP-only JWT cookie |
| `POST` | `/api/auth/login` | Public | Authenticate user, set HTTP-only JWT cookie |
| `POST` | `/api/auth/logout` | Optional | Revoke token `jti` in `TokenBlacklist`, clear cookie |
| `GET` | `/api/auth/me` | Required | Return current authenticated user profile |

### Interview Reports (`/api/interviews`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/interviews` | Required | Upload optional PDF + JD + self-description → generate & save AI report |
| `GET` | `/api/interviews` | Required | List reports with `search`, `minScore`, `maxScore`, `sortBy`, `page`, `limit` + stats |
| `GET` | `/api/interviews/:reportId` | Required | Fetch a single owned interview report |
| `PATCH` | `/api/interviews/:reportId/tasks` | Required | Persist roadmap task checkbox completion |
| `DELETE` | `/api/interviews/:reportId` | Required | Delete owned report (cascades to linked tailored resume) |

### Tailored Resume & PDF (`/api/interviews/:reportId/resume`)
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/interviews/:reportId/resume` | Required | Generate tailored resume JSON (reuses saved copy unless `forceRegenerate: true`) |
| `GET` | `/api/interviews/:reportId/resume` | Required | Retrieve saved tailored resume |
| `PUT` | `/api/interviews/:reportId/resume` | Required | Save candidate edits and template (`modern` / `classic`) |
| `GET` | `/api/interviews/:reportId/resume/preview` | Required | Trusted HTML preview (`default-src 'none'; style-src 'unsafe-inline';`) |
| `POST` | `/api/interviews/:reportId/resume/pdf` | Required | Render & stream A4 PDF (`application/pdf`) directly from saved JSON |

---

## Environment Variables (`backend/.env.example`)

```env
NODE_ENV=development
PORT=3000
MONGO_URI=
JWT_SECRET=
JWT_EXPIRES_IN=7d
GOOGLE_GENAI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
CLIENT_ORIGIN=http://localhost:5173
MAX_RESUME_SIZE_MB=5
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
AUTH_RATE_LIMIT_WINDOW_MS=900000
AUTH_RATE_LIMIT_MAX=15
AI_RATE_LIMIT_WINDOW_MS=900000
AI_RATE_LIMIT_MAX=10
AI_GLOBAL_RATE_LIMIT_MAX=60
AI_MAX_CONCURRENT=4
COOKIE_SAME_SITE=lax
COOKIE_SECURE=false
PUPPETEER_CACHE_DIR=
PUPPETEER_EXECUTABLE_PATH=
```

Frontend (`frontend/.env.example`):
```env
VITE_API_BASE_URL=/api
```

---

## Deployment

See [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md) and [DEPLOYMENT_CHECKLIST.md](DEPLOYMENT_CHECKLIST.md) for step-by-step GitHub, MongoDB Atlas, and single-service Render Docker deployment instructions (`Dockerfile` and `render.yaml` included).

---

## Acknowledgements & Originality

PrepPilot AI is written **independently from scratch** (original source code, schemas, prompts, templates, and light editorial UI). Architectural inspiration was drawn from the publicly indexed structure of `ankurdotio/interview-ai-yt` and its companion YouTube tutorial. Third-party open-source packages retain their respective licenses as listed in `backend/package-lock.json` and `frontend/package-lock.json`.
