# Deployment Guide

## Architecture Overview

```
┌─────────────┐      ┌──────────────────┐      ┌─────────────┐
│   Frontend   │─────▶│   Backend (API)  │─────▶│   MongoDB   │
│ React + Vite │      │  Node + Express  │      │             │
│  (static)    │      │                  │──┐   └─────────────┘
└─────────────┘      └──────────────────┘  │
                              │              ▼
                              │        ┌───────────┐
                              │        │   Redis   │ (optional —
                              │        │  (cache)  │  in-memory
                              │        └───────────┘  fallback)
                              ▼
                        ┌───────────┐
                        │  Groq API  │ (AI question gen/eval)
                        └───────────┘
```

The frontend is a static SPA (no server-side rendering) — deploy it to any static host/CDN. The backend is a standard stateless Node/Express process — deploy it anywhere that runs Node, scale horizontally by running more instances behind a load balancer (see [Scaling](#scaling) below).

## Backend

### Environment

Copy `backend/.env.example` to `backend/.env` and fill in at minimum `MONGO_URI` and `JWT_SECRET`. The app **fails fast at boot** with a clear message if either is missing (see `config/env.js`) rather than starting in a broken state.

Every other variable has a safe default and is documented inline in `.env.example`.

### Running in production

```bash
cd backend
npm ci --omit=dev   # or plain `npm ci` — devDependencies (jest, nodemon) aren't needed at runtime
NODE_ENV=production node server.js
```

Use a process manager (PM2, systemd, or your platform's built-in one — Render/Railway/Fly.io/Heroku all handle this) so the process restarts automatically on crash. The app already handles `SIGTERM`/`SIGINT` gracefully (drains in-flight requests before exiting — see `server.js`), which matters during rolling deploys.

### Database

- **Indexes** are defined on the Mongoose schemas themselves (`models/Interview.js`) and created automatically on first connection — no manual migration step needed for a fresh database. For an existing large collection, consider running `db.interviews.createIndexes()` manually during a maintenance window instead of relying on Mongoose's automatic (blocking) index build.
- **Backups**: see `scripts/backup-mongo.sh` — a `mongodump`-based script with retention pruning, meant to run nightly via cron. Test the restore path (`mongorestore`) before you need it for real.

### Caching

Works with zero configuration (in-memory, single-instance). For multi-instance deployments, set `REDIS_URL` so all instances share a cache — otherwise each instance has its own independent (and inconsistent) cache, which still works correctly, just with a lower effective hit rate. The cache layer fails open on any Redis error (falls through to the database), so a Redis outage degrades performance, not correctness.

### AI Provider (Groq)

Set `GROQ_API_KEY` (free tier available at console.groq.com). Without it, the app falls back to static, non-personalized questions/feedback rather than failing — see the fallback logic in every `aiService.js` function. This means the app is technically demo-able with zero AI cost, but the core value proposition needs a real key.

### Monitoring

Unset `MONITORING_DSN` by default — logs go to stdout as structured JSON (pino), which every major hosting platform (Render, Railway, Fly, Heroku, AWS) captures automatically into their own log viewer/aggregator. Set `MONITORING_DSN` + `npm install @sentry/node` to additionally forward errors to Sentry (or point another provider's DSN there if it uses a Sentry-compatible SDK).

### Health checks

Point your platform's health check at `GET /api/health`. Returns `200` when the database is connected, `503` when degraded — configure your load balancer/orchestrator to stop routing traffic to an instance reporting `503`.

## Frontend

### Build

```bash
cd frontend
npm ci
VITE_API_URL=https://your-backend.example.com/api npm run build
```

Output lands in `frontend/dist/` — a fully static site. Deploy it to Vercel, Netlify, Cloudflare Pages, S3+CloudFront, or any static host.

### CDN configuration

Vite emits content-hashed filenames (`index-Ab12Cd34.js`) under `dist/assets/` — safe to cache these with a very long `max-age` and `immutable`, since a code change always produces a new filename. `index.html` itself should **not** be cached (or cached very briefly), since it's what references the current hashed asset filenames.

Example Cloudflare/CDN cache rule:
- `/assets/*` → `Cache-Control: public, max-age=31536000, immutable`
- `/index.html`, `/manifest.webmanifest`, `/sw.js` → `Cache-Control: no-cache` (or a short max-age)

To serve assets from a separate CDN origin (rather than the same host as `index.html`), set `VITE_BASE` at build time, e.g. `VITE_BASE=https://cdn.example.com/abhyas/ npm run build`.

### PWA / Service Worker

The build generates `sw.js` (via `vite-plugin-pwa`), which caches the app shell for offline access and auto-updates on new deploys (`registerType: "autoUpdate"`). No extra deployment step needed — just make sure `sw.js` and `manifest.webmanifest` are served from the site root (not nested under a subpath) unless you've adjusted the PWA plugin's `scope` config to match.

### Environment variables

Only `VITE_API_URL` is required (points the frontend at the backend). Vite inlines `VITE_*` env vars at **build time**, not runtime — a rebuild is required to change it, it can't be swapped via a running container's environment the way backend env vars can.

## CORS

The backend's `CLIENT_URL` env var controls which origins are allowed (comma-separated for multiple, e.g. a staging + production frontend). Set this to your actual deployed frontend URL(s) — the default (`http://localhost:5173`) only works for local development.

## Scaling

The backend is stateless (session lives in a JWT cookie, not server memory) except for:
- **The in-memory cache** — fine to lose on restart/scale-out; set `REDIS_URL` for a shared cache across instances (see above).
- **The AI request queue** (`utils/aiQueue.js`) — per-instance, not shared. Each instance independently limits its own concurrent Groq calls (`AI_QUEUE_CONCURRENCY`, default 5); with N instances, total concurrent AI calls across the fleet can reach `N × AI_QUEUE_CONCURRENCY`. Size accordingly against your Groq rate limit, or reduce `AI_QUEUE_CONCURRENCY` as instance count grows.

Beyond that, add instances behind a standard load balancer and scale MongoDB (replica set / Atlas cluster) independently as data volume grows.

## Rollback

Since the frontend is fully static and content-hashed, rolling back is just re-pointing your host/CDN at a previous `dist/` build. The backend has no destructive migrations in this codebase (schema changes are additive-only — see the compatibility notes throughout the code), so rolling back the backend to a previous version alongside an already-migrated-forward database is safe: old code simply ignores fields it doesn't know about.
