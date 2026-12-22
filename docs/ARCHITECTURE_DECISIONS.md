# Architecture Decisions (Phase 2)

| # | Decision | Rationale |
| --- | --- | --- |
| 1 | **Express 5.x** | Native async error rejection forwarding, modern `path-to-regexp` v8 (`/{*splat}` catch-all syntax), long-term support. |
| 2 | **Node.js 24.x** | Matches local development runtime and pinned for Render via `engines` and `.nvmrc`. |
| 3 | **Single Render Web Service** | Express serves both `/api/*` and `frontend/dist` under one public domain, eliminating cross-site cookie friction and simplifying CORS/CSRF. |
| 4 | **MongoDB Atlas** | Managed cloud database kept separate from the Render compute instance. |
| 5 | **HTTP-Only JWT Cookies (`SameSite=Lax`, `Secure` in prod)** | Prevents XSS token theft; no `localStorage` storage and no Bearer token fallback. |
| 6 | **CSRF / Origin Protection** | `originGuard` middleware rejects cross-origin state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) whose `Origin`/`Referer` does not match `CLIENT_ORIGIN` or the request host. |
| 7 | **Vite Dev Proxy** | Proxies `/api` to `http://localhost:3000` so local development mirrors same-origin cookie behavior. |
| 8 | **Mongoose Models + TTL Blacklist** | `User`, `InterviewReport`, and `TokenBlacklist` (SHA-256 token hash + TTL index `{ expiresAt: 1, expireAfterSeconds: 0 }`). |
| 9 | **Structured Resume JSON + Original Templates** | Gemini outputs Zod-validated resume data rendered into escaped `modern` and `classic` HTML/CSS templates via Puppeteer. |
| 10 | **Reviewed Puppeteer Sandbox Policy** | Do **not** disable Chromium's sandbox (`--no-sandbox`) as an unreviewed deployment workaround; configure container/runtime sandboxing cleanly when implementing Phase 5 & deployment. |
