# Deployment Checklist — GitHub & Render

Use this checklist before and after pushing PrepPilot AI live.

## Pre-Push Checks
- [ ] Confirm `.gitignore` excludes `backend/.env`, `frontend/.env`, `node_modules/`, and `frontend/dist/`.
- [ ] Confirm `backend/.env.example` and `frontend/.env.example` contain placeholders only (no real keys).
- [ ] Confirm no real credentials, API keys, or personal resumes appear in `git diff --cached`.
- [ ] Run backend regression tests (`npm --prefix backend test`).
- [ ] Run frontend production build (`npm --prefix frontend run build`).
- [ ] Confirm `npm --prefix backend audit` and `npm --prefix frontend audit` report `0` vulnerabilities.

## GitHub Push
- [ ] Initialize Git if not already initialized (`git init`).
- [ ] Create your private or public GitHub repository.
- [ ] Commit source files cleanly (never force-add `.env`).
- [ ] Push `main` branch to GitHub.

## MongoDB Atlas Configuration
- [ ] Database user created with read/write access to `preppilot_ai`.
- [ ] Strong alphanumeric password set (avoids URI encoding pitfalls).
- [ ] Network Access allowlist configured.
- [ ] Connection string includes `/preppilot_ai?retryWrites=true&w=majority`.

## Render Single-Service Setup
- [ ] Create new Blueprint / Web Service from GitHub repo (`render.yaml` / `Dockerfile`).
- [ ] Confirm Health Check Path is `/api/health`.
- [ ] Set `MONGO_URI` in Render Environment (secret).
- [ ] Set `GOOGLE_GENAI_API_KEY` in Render Environment (secret).
- [ ] Verify `GEMINI_MODEL=gemini-3.5-flash-lite`.
- [ ] Verify `JWT_SECRET` is a strong random secret (32+ chars).
- [ ] Set `CLIENT_ORIGIN=https://<your-render-service>.onrender.com` (no trailing slash).
- [ ] Verify `COOKIE_SAME_SITE=lax` and `COOKIE_SECURE=true`.
- [ ] Verify `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium`.

## Post-Deploy Smoke Test
- [ ] Visit `https://<your-render-service>.onrender.com/api/health` → expect HTTP `200`, `database.ready: true`.
- [ ] Register a test account and confirm redirect to `/dashboard`.
- [ ] Reload `/dashboard` and confirm HTTP-only cookie session persists.
- [ ] Submit a text-based PDF resume + job description on `/analyze` → verify report renders.
- [ ] Toggle a roadmap task checkbox, reload, confirm completion persists.
- [ ] Open Resume Builder, generate draft, edit a field, save, preview both `Modern` and `Classic` templates.
- [ ] Download a PDF and confirm selectable text (monitor Render logs for any Chromium sandbox/memory errors).
- [ ] Delete the test report and sign out.
- [ ] Verify `/login` redirects properly when signed out and `/reports/<deleted-id>` returns error/404.
