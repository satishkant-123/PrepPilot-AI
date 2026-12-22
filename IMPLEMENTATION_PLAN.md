# PrepPilot AI — Implementation Plan (Phase 1)

> **Status:** Phase 1 approved — updated with final architectural decisions. Phase 2 scaffolding in progress.  
> **Workspace:** `/Users/satishkant/Desktop/PrepPilot-AI`  
> **Reference Architecture:** [ankurdotio/interview-ai-yt](https://github.com/ankurdotio/interview-ai-yt) (companion tutorial: [YouTube `zG3hNL08Dro`](https://youtu.be/zG3hNL08Dro))

---

## 1. Environment & Workspace Inspection

| Item | Finding | Notes |
| --- | --- | --- |
| Workspace directory | Empty (`0` files) | Clean slate ready for monorepo-style `backend/` + `frontend/` layout |
| Node.js | `v24.21.0` | Pinned to `"engines": { "node": "24.x" }` and `.nvmrc` (`24`) to match local and Render |
| npm | `11.19.0` | Supports modern lockfiles and workspace scripts cleanly |
| Git | `2.54.0 (Apple Git-157)` | Ready for `git init` after approval (nothing pushed or deployed yet) |

---

## 2. Reference Project Analysis & Licensing Note

Based on publicly indexed documentation for `ankurdotio/interview-ai-yt` (via DeepWiki and GitHub search; note that direct repository fetching and YouTube playback are outside our offline planning sandbox, so the license file could not be inspected directly):

### Reference Architecture Observed
- **Client-Server Decoupled Layout:** Separate `Backend/` (Node.js + Express + MongoDB/Mongoose) and `Frontend/` (React + Vite) directories.
- **Backend Layers:** `server.js` entry point → `src/app.js` (global middleware & route mounting) → `config/database.js`, `models/`, `routes/`, `controllers/`, `middlewares/` (JWT auth, Multer memory storage upload), `services/ai.service.js` (`@google/genai`).
- **Core Data Flow:**
  1. Authenticated user submits a job description, optional self-description, and optional PDF resume (`multipart/form-data`).
  2. Multer buffers the PDF in memory → `pdf-parse` extracts raw resume text.
  3. Backend calls Google Gemini with structured JSON schema constraints (Zod → JSON Schema) to produce match score, technical questions, behavioral questions, skill gaps with severity, and a day-by-day preparation roadmap.
  4. Report is persisted to MongoDB (`InterviewReport`) and returned to the React frontend.
  5. Frontend renders a multi-column report dashboard with score visualization, tabbed Q&A, roadmap, and skill gaps.
  6. Separate AI endpoint generates tailored HTML resume content → Puppeteer renders it to an A4 PDF buffer → streamed back to the client.
- **Frontend State Pattern:** Feature-based folders (`auth`, `interview`) using React Context API + custom hooks (`useAuth`, `useInterview`) over an API service layer.

### Licensing & Originality Policy
- No `LICENSE` file for `ankurdotio/interview-ai-yt` was confirmed via public search results.
- **PrepPilot AI will be written 100% independently** — original source code, folder conventions, API validation, prompts, schemas, and a custom Tailwind CSS UI. We will not copy or rename reference code.
- If any authorized third-party code or snippets are ever incorporated later, their original license and attribution notices will be verified and preserved in `THIRD_PARTY_NOTICES.md`.

### Key Improvements Over the Reference Pattern
| Area | Reference Pattern | PrepPilot AI Upgrade |
| --- | --- | --- |
| Password hashing | `bcrypt` (native addon) | `bcryptjs` (pure JS — reliable on Node 24 & Render) |
| Frontend styling | Custom CSS/SCSS | **Tailwind CSS** responsive design system with modern dashboard UI |
| Validation | AI schema validation | **Zod** validation for both HTTP request inputs and AI JSON responses |
| Auth & Logout | Cookie JWT | HTTP-only JWT cookie (`SameSite=Lax`, `Secure` in prod) + **MongoDB TTL `TokenBlacklist`** + Origin/CSRF guard (no Bearer fallback, no `localStorage`) |
| Security hardening | Basic CORS / cookies | `helmet`, `express-rate-limit` (stricter on AI/auth routes), PDF magic-byte validation, HTML sanitization & network-request blocking in Puppeteer |
| Report management | Create, list, view, resume PDF | Adds report deletion, dashboard analytics summary, search/filter on history, retry/loading states, and graceful error handling |
| PDF generation | Direct HTML → Puppeteer | Structured resume JSON or sanitized HTML wrapped in an original, ATS-friendly A4 HTML/CSS template + browser lifecycle & timeout guards |

---

## 3. High-Level System Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                      Frontend (React + Vite + TW)                    │
│  Pages: Landing, Login, Register, Dashboard, New Analysis, Report    │
│  State: AuthContext + InterviewContext  |  HTTP: Axios (credentials) │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │ HTTPS / JSON + Multipart FormData
                                   │ HttpOnly JWT Cookie
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                   Backend (Node.js + Express + ESM)                  │
│  Middlewares: Helmet, CORS, RateLimit, CookieParser, Zod, Auth,      │
│               Multer (memoryStorage, PDF only), ErrorHandler         │
│                                                                      │
│  ┌─────────────┐  ┌──────────────────┐  ┌─────────────────────────┐  │
│  │ Auth Module │  │ Interview Module │  │ Resume PDF Module       │  │
│  │ bcryptjs +  │  │ pdf-parse +      │  │ Gemini tailored content │  │
│  │ JWT + TTL   │  │ Gemini JSON      │  │ + Sanitized HTML +      │  │
│  │ Blacklist   │  │ (Zod validated)  │  │ Puppeteer A4 PDF stream │  │
│  └──────┬──────┘  └────────┬─────────┘  └────────────┬────────────┘  │
└─────────┼──────────────────┼─────────────────────────┼───────────────┘
          │                  │                         │
          ▼                  ▼                         ▼
┌──────────────────┐  ┌────────────────────┐  ┌────────────────────────┐
│  MongoDB Atlas   │  │ Google Gemini API  │  │ Headless Chromium      │
│  Users, Reports, │  │ (@google/genai)    │  │ (Puppeteer)            │
│  TokenBlacklist  │  │ gemini-2.5-flash   │  │ Local/Render Cache     │
└──────────────────┘  └────────────────────┘  └────────────────────────┘
```

---

## 4. Folder Structure

We will use a clean two-package layout inside `/Users/satishkant/Desktop/PrepPilot-AI` plus deployment configs at the root.

```text
PrepPilot-AI/
├── README.md
├── IMPLEMENTATION_PLAN.md
├── .gitignore
├── render.yaml                       # Render Blueprint (backend web service + frontend static site)
├── render-build.sh                   # Backend build script installing Puppeteer Chrome binary
│
├── backend/
│   ├── package.json                  # "type": "module", engines >=20
│   ├── .env.example
│   ├── server.js                     # Loads env, connects DB, starts HTTP server, graceful shutdown
│   └── src/
│       ├── app.js                    # Express app setup, security middleware, routes, error handler
│       ├── config/
│       │   ├── env.js                # Zod-validated environment configuration loader
│       │   └── database.js           # Mongoose connection helper + event logging
│       ├── constants/
│       │   └── index.js              # Upload limits, cookie config, pagination defaults
│       ├── models/
│       │   ├── user.model.js
│       │   ├── tokenBlacklist.model.js
│       │   └── interviewReport.model.js
│       ├── schemas/
│       │   ├── auth.schema.js        # Zod schemas for register/login
│       │   ├── interview.schema.js   # Zod schemas for report request + AI structured output
│       │   └── resume.schema.js      # Zod schema for AI-generated tailored resume data
│       ├── middlewares/
│       │   ├── auth.middleware.js    # Verifies JWT cookie/Bearer token & checks TokenBlacklist
│       │   ├── validate.middleware.js# Generic Zod request validator (body/params/query)
│       │   ├── upload.middleware.js  # Multer memoryStorage + MIME/size/PDF magic-byte check
│       │   ├── rateLimit.middleware.js# General, auth, and AI rate limiters
│       │   └── error.middleware.js   # Centralized AppError + Mongoose/Zod/Multer error formatter
│       ├── controllers/
│       │   ├── auth.controller.js
│       │   └── interview.controller.js
│       ├── services/
│       │   ├── ai.service.js         # @google/genai client, report & resume generation prompts
│       │   ├── pdfParser.service.js  # pdf-parse wrapper (handles buffer → clean text)
│       │   ├── pdfGenerator.service.js# Puppeteer wrapper + safe HTML template → PDF Buffer
│       │   └── resumeTemplate.js     # Original, ATS-friendly, escaped HTML/CSS resume templates
│       ├── routes/
│       │   ├── health.routes.js
│       │   ├── auth.routes.js
│       │   └── interview.routes.js
│       └── utils/
│           ├── asyncHandler.js       # Express async error wrapper
│           ├── appError.js           # Operational error class with statusCode
│           ├── jwt.js                # Sign/verify/decode helpers & cookie options
│           └── sanitize.js           # HTML escaping utility for resume template rendering
│
└── frontend/
    ├── package.json
    ├── .env.example
    ├── index.html
    ├── vite.config.js                # Vite + Tailwind v4 plugin + dev API proxy
    └── src/
        ├── main.jsx
        ├── index.css                 # Tailwind directives & PrepPilot AI design tokens
        ├── App.jsx                   # Router provider + Context providers + Toast container
        ├── services/
        │   ├── api.js                # Axios instance (baseURL, withCredentials, 401 interceptor)
        │   ├── auth.service.js       # Auth API functions
        │   └── interview.service.js  # Interview & PDF download API functions
        ├── context/
        │   ├── AuthContext.jsx       # Current user, auth loading, login/register/logout
        │   └── InterviewContext.jsx  # Reports list, active report, generating/downloading states
        ├── hooks/
        │   ├── useAuth.js
        │   └── useInterview.js
        ├── components/
        │   ├── common/
        │   │   ├── Button.jsx
        │   │   ├── Input.jsx
        │   │   ├── Badge.jsx
        │   │   ├── Card.jsx
        │   │   ├── Spinner.jsx
        │   │   ├── EmptyState.jsx
        │   │   ├── ConfirmModal.jsx
        │   │   └── ProtectedRoute.jsx
        │   ├── layout/
        │   │   ├── Navbar.jsx
        │   │   ├── AppShell.jsx      # Responsive sidebar/topbar layout for authenticated views
        │   │   └── Footer.jsx
        │   └── interview/
        │       ├── MatchScoreRing.jsx       # SVG circular gauge (high/mid/low thresholds)
        │       ├── ResumeDropzone.jsx       # Drag-and-drop PDF upload with validation feedback
        │       ├── QuestionCard.jsx         # Expandable Q&A card (question, intention, suggested answer)
        │       ├── SkillGapList.jsx         # Severity-tagged skill gap pills & explanations
        │       ├── RoadmapTimeline.jsx      # Day-by-day preparation timeline with checkable tasks
        │       ├── ReportHistoryCard.jsx    # Summary card for dashboard history grid/list
        │       └── ResumePreviewModal.jsx   # Trigger/preview download options for tailored PDF
        ├── pages/
        │   ├── LandingPage.jsx       # Public marketing hero, feature overview, how it works
        │   ├── LoginPage.jsx
        │   ├── RegisterPage.jsx
        │   ├── DashboardPage.jsx     # Stats overview + search/filter + recent report history
        │   ├── NewAnalysisPage.jsx   # Resume upload + JD + self-description submission form
        │   ├── ReportDetailPage.jsx  # Responsive 3-column prep workspace (tabs, Q&A/roadmap, score/gaps)
        │   └── NotFoundPage.jsx
        └── utils/
            ├── formatters.js         # Date formatting, score color/label mapping
            └── download.js           # Blob → browser PDF file download helper
```

---

## 5. MongoDB Database Models (Mongoose)

### 5.1 `User` (`users` collection)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `_id` | `ObjectId` | Auto-generated |
| `username` | `String` | `required`, `trim`, `unique`, `minlength: 3`, `maxlength: 30` |
| `email` | `String` | `required`, `trim`, `lowercase`, `unique`, valid email regex |
| `password` | `String` | `required`, `minlength: 8`, `select: false` (never returned in queries by default; hashed via `bcryptjs` pre-save hook with 12 salt rounds) |
| `createdAt` / `updatedAt` | `Date` | Mongoose `timestamps: true` |

**Indexes:**
- Unique index on `email`
- Unique index on `username`

---

### 5.2 `TokenBlacklist` (`token_blacklists` collection)
Supports immediate server-side JWT invalidation on logout.

| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `token` | `String` | `required`, `unique`, `index` (store SHA-256 hash of JWT rather than raw token for defense in depth) |
| `expiresAt` | `Date` | `required` — matches the JWT `exp` claim |

**Indexes:**
- Unique index on `token`
- **TTL index** on `expiresAt` (`expireAfterSeconds: 0`) so MongoDB automatically purges expired entries.

---

### 5.3 `InterviewReport` (`interview_reports` collection)
| Field | Type | Constraints / Notes |
| --- | --- | --- |
| `user` | `ObjectId` | `ref: "User"`, `required`, `index` |
| `title` | `String` | `required`, `trim`, `maxlength: 120` (target role / job title extracted or provided) |
| `company` | `String` | `trim`, `maxlength: 120`, optional (helpful for dashboard filtering) |
| `jobDescription` | `String` | `required`, `maxlength: 15000` |
| `resumeText` | `String` | `default: ""` (parsed plain text from uploaded PDF; raw PDF is not persisted on disk) |
| `resumeFileName` | `String` | `default: ""` (original filename for display only, sanitized) |
| `selfDescription` | `String` | `default: ""`, `maxlength: 5000` |
| `matchScore` | `Number` | `required`, `min: 0`, `max: 100` |
| `summary` | `String` | `default: ""` (concise executive summary of fit & key focus areas) |
| `technicalQuestions` | `Array<QuestionSubSchema>` | `{ question: String, intention: String, answer: String, difficulty?: "easy" \| "medium" \| "hard" }` |
| `behavioralQuestions` | `Array<QuestionSubSchema>` | `{ question: String, intention: String, answer: String }` |
| `skillGaps` | `Array<SkillGapSubSchema>` | `{ skill: String, severity: "low" \| "medium" \| "high", recommendation: String }` |
| `preparationPlan` | `Array<RoadmapDaySubSchema>` | `{ day: Number, focus: String, tasks: [String] }` |
| `completedTasks` | `Array<String>` | Optional interactive checklist persistence (`"day-1-task-0"` keys) |
| `createdAt` / `updatedAt` | `Date` | Mongoose `timestamps: true` |

**Indexes:**
- Compound index `{ user: 1, createdAt: -1 }` for fast paginated user history queries.

---

## 6. REST API Endpoints

Base prefix: `/api/v1` (with `/api` health alias for convenience).

### 6.1 Health Check
| Method | Endpoint | Auth | Description | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Server & DB readiness probe for Render | `200` `{ status: "ok", db: "connected", timestamp }` |

### 6.2 Authentication (`/api/v1/auth`)
| Method | Endpoint | Auth | Body / Input | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | `{ username, email, password }` | `201` `{ user }` + sets HttpOnly JWT cookie |
| `POST` | `/api/v1/auth/login` | Public | `{ email, password }` | `200` `{ user }` + sets HttpOnly JWT cookie |
| `POST` | `/api/v1/auth/logout` | Protected (or accepts cookie) | — | `200` `{ message }` + blacklists token hash + clears cookie |
| `GET` | `/api/v1/auth/me` | Protected | — | `200` `{ user }` (used on app load to hydrate `AuthContext`) |

### 6.3 Interview Reports & Resume PDF (`/api/v1/interviews`)
| Method | Endpoint | Auth | Request Payload | Response |
| --- | --- | --- | --- | --- |
| `POST` | `/api/v1/interviews` | Protected | `multipart/form-data`: `title?`, `company?`, `jobDescription` (req), `selfDescription?`, `resume?` (PDF file, max 5 MB). Either `resume` or `selfDescription` must be provided. | `201` `{ report }` |
| `GET` | `/api/v1/interviews` | Protected | Query: `?search=&minScore=&page=1&limit=12` | `200` `{ reports: [...], stats: { total, avgScore, highMatchCount }, pagination }` (excludes bulky `resumeText` & `jobDescription` from list payload) |
| `GET` | `/api/v1/interviews/:reportId` | Protected | Param: `reportId` (ObjectId, scoped to `req.user._id`) | `200` `{ report }` |
| `PATCH` | `/api/v1/interviews/:reportId/tasks` | Protected | `{ taskKey, completed }` | `200` `{ completedTasks }` (persists roadmap checklist progress) |
| `DELETE` | `/api/v1/interviews/:reportId` | Protected | Param: `reportId` (scoped to `req.user._id`) | `200` `{ message: "Report deleted" }` |
| `POST` | `/api/v1/interviews/:reportId/resume/pdf` | Protected | Optional `{ template?: "modern" \| "classic" }` | `200` binary stream (`Content-Type: application/pdf`, `Content-Disposition: attachment; filename="PrepPilot-Resume-<slug>.pdf"`) |

### Standard Error Response Format
```json
{
  "success": false,
  "message": "Human-readable error summary",
  "errors": [{ "field": "jobDescription", "message": "Required" }],
  "requestId": "optional-trace-id"
}
```

---

## 7. Frontend Pages, Routes & Components

### Route Map
| Route | Page | Access | Purpose |
| --- | --- | --- | --- |
| `/` | `LandingPage` | Public | Hero section, product walkthrough, feature highlights, CTA |
| `/login` | `LoginPage` | Guest only (redirects to `/dashboard` if signed in) | Email/password sign-in |
| `/register` | `RegisterPage` | Guest only | Account creation with inline validation |
| `/dashboard` | `DashboardPage` | Protected | Summary KPIs (reports count, avg match score, top score), search/filter bar, history cards with delete & open actions |
| `/analyze` | `NewAnalysisPage` | Protected | Clean two-pane form: Job Description + Role/Company on left, Resume PDF Dropzone + Self-Description on right, generation progress state |
| `/reports/:reportId` | `ReportDetailPage` | Protected | Responsive 3-column interview prep workspace: left tab nav (Technical Q&A / Behavioral Q&A / Prep Roadmap), center interactive content pane, right sidebar (MatchScoreRing, executive summary, SkillGapList, Download Tailored Resume PDF button) |
| `*` | `NotFoundPage` | Public | Clean 404 fallback |

### Visual Design Direction
- Clean, modern SaaS aesthetic (slate/neutral dark-mode-ready or crisp light canvas with indigo/violet primary accent and emerald/amber/rose semantic colors for match scores and skill-gap severity).
- Full mobile responsiveness (collapses 3-column report detail view into stacked tabs/sections on tablets & phones).
- Accessible keyboard navigation, focus states, loading skeletons during AI generation, and toast notifications for errors/success.

---

## 8. Dependencies List

### Backend (`backend/package.json`)
**Production Dependencies (verified installed in Phase 2, 0 vulnerabilities):**
- `express` (`5.3.0`) — Express 5 with native async error forwarding & `/{*splat}` routing
- `mongoose` (`9.13.6`) — MongoDB ODM (includes patched MongoDB driver)
- `@google/genai` (`1.52.0`) — Official unified Google Gemini SDK
- `zod` (`4.6.7`) — Request payload, environment variable, and AI output validation (native `z.toJSONSchema()` available)
- `bcryptjs` (`3.0.3`) — Pure-JS password hashing
- `jsonwebtoken` (`9.0.3`) — JWT signing and verification
- `cookie-parser` (`1.4.7`) — Parse HTTP-only auth cookies
- `cors` (`2.8.6`) — Origin-restricted CORS with `credentials: true`
- `dotenv` (`17.4.2`) — Load `.env` variables locally
- `helmet` (`8.3.1`) — Secure HTTP response headers
- `express-rate-limit` (`7.5.1`) — Throttle API, auth, and AI/PDF endpoints
- `multer` (`2.5.0`) — Multipart file upload handling (`memoryStorage`)
- `pdf-parse` (`2.4.5`) — Extract text from uploaded PDF buffers (v2 `PDFParse` class API)
- `puppeteer` (`26.3.0`) — Headless Chromium HTML-to-PDF renderer (patched dependencies)

**Development Dependencies:**
- `supertest` (`7.3.2`) — HTTP integration tests (paired with Node.js 24 built-in `node --test` and `node --watch`)

### Frontend (`frontend/package.json`)
**Production Dependencies (verified installed in Phase 2, 0 vulnerabilities):**
- `react` (`19.3.1`), `react-dom` (`19.3.1`)
- `react-router-dom` (`7.18.8`)
- `axios` (`1.23.0`)
- `lucide-react` (`0.511.0`)

**Development Dependencies:**
- `vite` (`6.4.6`), `@vitejs/plugin-react` (`4.7.0`)
- `tailwindcss` (`4.3.5`), `@tailwindcss/vite` (`4.3.5`)

---

## 9. Environment Variables

No real keys are required during Phase 1. Phase 2 will create `.env.example` files containing only placeholders.

### Backend (`backend/`)
- Express **5.x** (ESM `"type": "module"`, Node.js **24.x**, wildcard syntax `/{*splat}`)
- Layers: `config/`, `controllers/`, `routes/`, `models/`, `middleware/`, `services/`, `utils/`, `validators/`, `tests/`
- Entry point: `backend/server.js` binding to `0.0.0.0:${PORT || 3000}` with graceful shutdown
- Serves compiled `frontend/dist` in production under the **same public domain**

### Health Check
- `GET /api/health` — returns `200` when MongoDB is ready, `503` degraded when unavailable (no secrets or connection details exposed)

### Environment Variables (`backend/.env.example`)
```env
NODE_ENV=development
PORT=3000
MONGO_URI=
JWT_SECRET=
JWT_EXPIRES_IN=7d
GOOGLE_GENAI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
CLIENT_ORIGIN=http://localhost:5173
MAX_RESUME_SIZE_MB=5
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
COOKIE_SAME_SITE=lax
COOKIE_SECURE=false
PUPPETEER_CACHE_DIR=
PUPPETEER_EXECUTABLE_PATH=
```

### `frontend/.env.example`
```env
# Backend API Base URL (omit trailing slash)
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

> **Production Cookie Note:** When frontend and backend run on different Render subdomains (`*.onrender.com`), set `COOKIE_SAME_SITE=none` and `COOKIE_SECURE=true`, and configure exact `CLIENT_URL` in CORS (never `*` with `credentials: true`).

---

## 10. Authentication & Security Plan

1. **Password Security:** `bcryptjs` with 12 salt rounds; `password` marked `select: false` in Mongoose schema and stripped from serialized responses.
2. **JWT & Session Lifecycle:**
   - Signed with HS256 using a strong secret validated at startup via Zod (`min(32)` chars).
   - Stored in an `HttpOnly` cookie (`httpOnly: true`, `secure: true` in prod, `sameSite` configurable).
   - `auth.middleware.js` accepts token from cookie (primary) or `Authorization: Bearer <token>` header (optional fallback for API clients/tests).
   - On logout, SHA-256 hash of the token is inserted into `TokenBlacklist` with MongoDB TTL set to the token's `exp`.
3. **Authorization (IDOR Prevention):** Every `GET`, `PATCH`, `DELETE`, and PDF route queries strictly with `{ _id: reportId, user: req.user._id }`. Valid ObjectId format is enforced via Zod before hitting Mongoose.
4. **Input Validation & Injection Defense:**
   - Zod schemas validate all request bodies, query params, and route params.
   - Unknown fields are stripped.
   - User-supplied search strings are regex-escaped before MongoDB `$regex` queries to prevent ReDoS.
   - No raw HTML or user input is interpolated directly into Mongoose queries.
5. **File Upload Hardening:**
   - `multer.memoryStorage()` (no untrusted files saved to disk).
   - Max file size: `5 MB` (`MAX_RESUME_SIZE_MB`).
   - Accept only `application/pdf` MIME type + `.pdf` extension **and** verify PDF magic bytes (`%PDF-`) on the buffer before calling `pdf-parse`.
6. **HTTP Headers, CORS & Rate Limiting:**
   - `helmet()` enabled globally.
   - CORS allows only `CLIENT_URL` with `credentials: true`.
   - Rate limit tiers:
     - Global API: `120 req / 15 min` per IP
     - Auth (`/login`, `/register`): `15 req / 15 min` per IP
     - AI & PDF generation (`POST /interviews`, `POST .../resume/pdf`): `10 req / 15 min` per user/IP
7. **Puppeteer Security (XSS / SSRF Mitigation):**
   - Never pass raw LLM-generated arbitrary HTML/JS straight into Puppeteer.
   - Preferred approach: Gemini returns **structured resume JSON** (name, contact, summary, experience bullets, projects, skills, education) validated with Zod → rendered into our own **escaped HTML/CSS template** (`sanitize.js`).
   - Enable Puppeteer request interception to **abort all external network requests** (`page.setRequestInterception(true)`), disable JavaScript (`page.setJavaScriptEnabled(false)`), and enforce a 30-second render timeout.

---

## 11. Gemini Integration & PDF Pipeline Plan

### 11.1 Resume PDF Parsing (`pdfParser.service.js`)
1. Receive `req.file.buffer` from Multer.
2. Verify `%PDF-` magic bytes.
3. Extract text via `pdf-parse` (for v2: `const parser = new PDFParse({ data: buffer }); const result = await parser.getText(); await parser.destroy();`).
4. Normalize whitespace, collapse repeated blank lines, and cap length (e.g., 25,000 chars) to control prompt token cost.
5. If extraction returns empty text (e.g., scanned image-only PDF), return a clear `400` error telling the user to upload a text-based PDF or fill in the Self-Description field.

### 11.2 Structured AI Interview Report (`ai.service.js`)
- Uses `@google/genai` `GoogleGenAI({ apiKey })`.
- Default model: `gemini-2.5-flash` (configurable via `GEMINI_MODEL`).
- Config:
  - `responseMimeType: "application/json"`
  - `responseJsonSchema`: JSON schema derived from our Zod `interviewReportOutputSchema`
  - `temperature: 0.3` for consistent scoring and structured output
  - Clear `systemInstruction` instructing the model to act as a senior technical interviewer and career coach, evaluate strictly against the provided JD and resume, and avoid fabricating candidate experience.
- Output is parsed with `JSON.parse(response.text)` and re-validated via `interviewReportOutputSchema.parse(...)`.
- Retry policy: 1 automatic retry on transient `429`/`503`/malformed JSON errors; clean `502`/`503` user-facing error otherwise.

### 11.3 Tailored Resume Generation & PDF Export (`pdfGenerator.service.js`)
1. Load the stored `InterviewReport` (owned by `req.user._id`).
2. Call Gemini with `resumeText`, `selfDescription`, `jobDescription`, and `skillGaps` using a strict **Zod structured resume schema** (so we guarantee ATS-friendly formatting and truthful tailoring — no hallucinated employers/degrees).
3. Render the validated JSON into an original, clean A4 HTML/CSS template (`modern` or `classic` theme) with every field HTML-escaped.
4. Launch Puppeteer with containerized Linux flags (`--no-sandbox`, `--disable-setuid-sandbox`, `--disable-dev-shm-usage`, `--disable-gpu`), set `setJavaScriptEnabled(false)` and block external requests, call `page.setContent(html, { waitUntil: "domcontentloaded" })`, export `page.pdf({ format: "A4", printBackground: true, margin: ... })`.
5. Always close the page/browser cleanly in a `finally` block (with a simple mutex/semaphore to prevent concurrent Chromium instances from exhausting free-tier RAM on Render).
6. Stream the PDF buffer with `Content-Type: application/pdf` and safe `Content-Disposition` filename.

---

## 12. Production Deployment Plan (Render + MongoDB Atlas + GitHub)

### 12.1 MongoDB Atlas
1. Create a free M0 cluster in MongoDB Atlas.
2. Create a dedicated database user with read/write privileges scoped to `preppilot_ai`.
3. Configure Network Access allowlist (or Render outbound IPs / `0.0.0.0/0` with strong credentials if Render dynamic egress is used).
4. Copy the SRV connection string into Render's `MONGODB_URI` secret env var.

### 12.2 Render Deployment (Single Web Service)

1. **Single Web Service (`preppilot-ai`)**
   - Runtime: Node.js **24.x** (matching `.nvmrc` and `engines`)
   - Build step builds `frontend/` (`npm --prefix frontend install && npm --prefix frontend run build`) and installs `backend/` (`npm --prefix backend install`).
   - Start Command: `npm --prefix backend start` (`node server.js`, bound to `0.0.0.0` on `process.env.PORT`)
   - Health Check Path: `/api/health`
   - Same-origin serving: Express serves `frontend/dist` and routes non-API GET requests via Express 5 `/{*splat}` catch-all to `index.html`.
   - Environment Variables: `NODE_ENV=production`, `PORT` (provided by Render), `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=7d`, `GOOGLE_GENAI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`, `CLIENT_ORIGIN=https://<service>.onrender.com`, `COOKIE_SAME_SITE=lax`, `COOKIE_SECURE=true`, `PUPPETEER_CACHE_DIR`.
   - Puppeteer sandbox note: Do **not** blindly pass `--no-sandbox` as an unreviewed workaround; evaluate proper sandbox configuration or reviewed managed-browser deployment approach in Phase 5 / deployment phase.

### 12.3 Deployment Risks & Mitigations
- **Render free tier RAM (512 MB) & Chromium:** Puppeteer can spike memory. We will serialize PDF exports (max 1 concurrent render), close pages/browsers in `finally`, and disable GPU/shared-memory usage. If Render's native environment ever hits missing shared-library errors with full Puppeteer, we have a clean fallback path to swap in `puppeteer-core` + `@sparticuz/chromium` without touching controllers or templates.
- **Cold starts:** Free Render web services sleep after inactivity; our frontend will show a friendly "Waking up server..." state on slow initial health/auth requests rather than failing silently.
- **GitHub workflow:** Commit `render.yaml`, `render-build.sh`, and `.env.example` files only — never commit `.env`, `node_modules`, or real API keys.

---

## 13. Phased Execution Roadmap (Pending Approval)

| Phase | Scope | Exit Criteria |
| --- | --- | --- |
| **Phase 1 (Current)** | Environment audit, architecture design, `IMPLEMENTATION_PLAN.md` | Approved by user |
| **Phase 2** | Initialize Git, scaffold `backend/` & `frontend/`, install dependencies, add `.env.example`, `.gitignore`, DB connection, health endpoint | Both servers start cleanly locally (no real Gemini key needed yet) |
| **Phase 3** | Auth module (User, TokenBlacklist, bcryptjs, JWT cookies, Zod validation, rate limits) + Frontend auth pages & `AuthContext` | Register → Login → `/me` → Protected routes → Logout revocation verified |
| **Phase 4** | Interview Analysis module (Multer, PDF magic-byte check, `pdf-parse`, `@google/genai` structured output, `InterviewReport` CRUD + task checklist) | End-to-end report generation (with mock/unit test mode when API key absent, plus live check once key is supplied) |
| **Phase 5** | Tailored Resume JSON + escaped HTML templates + Puppeteer PDF streaming + Frontend download flow | Valid A4 PDF downloads cleanly with sanitized content |
| **Phase 6** | Polish UI/UX (LandingPage, Dashboard analytics/search, ReportDetail 3-column responsive view, error/empty/loading states) | Clean production build (`npm run build`), responsive check, end-to-end smoke test |
| **Phase 7** | Add `render.yaml`, `render-build.sh`, README docs & deployment checklist | Ready for user-initiated GitHub push & Render/Atlas deployment |

---

## 14. Open Questions / Decisions for Approval

Before moving to Phase 2, please confirm:
1. **Express version:** Proceed with **Express 4** (`^4.21.x`) for maximum middleware stability (vs Express 5)?
2. **Auth cookies in production:** Use **HttpOnly cookies** with `SameSite=None; Secure` across separate Render subdomains (recommended), or serve frontend & backend under a single origin / Bearer header?
3. **Resume PDF generation strategy:** Use our **structured JSON + original ATS-friendly HTML/CSS templates (`modern` & `classic`)** rendered via Puppeteer (recommended for security, consistency, and zero XSS risk)?
4. **Workspace folder layout:** Confirm `backend/` + `frontend/` lowercase directory naming inside `/Users/satishkant/Desktop/PrepPilot-AI`.
5. **Phase 2 start:** Approve this plan so we can begin scaffolding and implementing Phase 2.
