# Abhyas — Your Interview Co-Pilot

> Practice like it's real, before it actually is.

Abhyas is an AI-powered mock interview platform. Upload your resume, pick a target role,
and get a realistic, adaptive interview with instant feedback, scoring, and progress tracking.

## Status

🚧 Under active development. See [ROADMAP.md](./ROADMAP.md) for phase-by-phase progress.

Currently shipped:
- [x] Phase 1 — Authentication (signup / login / JWT / protected routes)
- [x] Phase 2 — Resume Upload + Parsing (PDF text extraction, skill/section detection)
- [x] Phase 3 — Dashboard (stats, start-interview flow, interview history)
- [x] Phase 4 — AI Question Generation (Groq, resume-personalized)
- [x] Phase 5 — Real Interview Flow (interactive Q&A loop, per-answer AI feedback + score, session completion with overall score)
- [x] Phase 6 — Feedback System (4-dimension scoring: clarity, technical accuracy, completeness, confidence)
- [x] Phase 7 — Session Summary + Analytics (strengths, weak areas, recommended topics, score-history chart)
- [x] Phase 8 — Voice Mode (speech-to-text answers, text-to-speech questions, pause/resume)
- [x] Phase 9 — ATS Resume Score (paste a job description, get match score + missing keywords + suggestions)
- [x] Bonus — AI Interviewer Personalities (Friendly HR, Strict FAANG, Startup Founder, Senior Engineer)
- [x] Bonus — Coding Round (in-browser code editor for JS/Python/Java/C++ technical questions)

## Production Readiness

On top of the feature phases above, Abhyas has gone through a full production-hardening pass — same APIs, auth, schema, and UI flows, but built out into a multi-tenant SaaS platform. Full details in [`docs/`](./docs):

- **Infrastructure**: centralized error handling, structured logging, health checks, env validation, API versioning (`/api/v1/*`), rate limiting, security headers, NoSQL/XSS sanitization, response compression, DB indexing, Redis-ready caching with in-memory fallback
- **Performance**: code splitting, lazy loading, memoization, pagination + infinite scroll, a bounded AI request queue with retry/backoff, PWA support
- **UX**: bookmarks, personal notes, interview transcripts/replay, recruiter scorecards, streaks/XP/badges, dark mode, keyboard shortcuts, accessibility (skip links, focus-visible, reduced-motion)
- **AI**: company-specific interview modes, AI mentor chat, flashcards, study plans, GitHub profile analysis, resume optimization, placement readiness scoring
- **Enterprise**: role-based access control, an admin dashboard (user management, analytics, feature flags, audit logs, CSV/PDF exports), multi-user organization support for colleges/training institutes, opt-in public candidate profiles
- **Reliability**: global error boundaries, session-expiry handling, auto-saved interview drafts, a pluggable monitoring hook, a documented backup strategy
- **Developer experience**: [API reference](./docs/API.md), [component guide](./docs/COMPONENTS.md), [testing strategy](./docs/TESTING.md) (with a real, running test suite on both sides), [deployment guide](./docs/DEPLOYMENT.md), [architecture notes](./docs/ARCHITECTURE.md)

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React + Vite, code-split routes, PWA (vite-plugin-pwa) |
| Backend | Node.js + Express |
| Database | MongoDB + Mongoose |
| Cache | Redis (optional) with automatic in-memory fallback |
| Auth | JWT + HttpOnly Cookies, role-based access control |
| AI | Groq API (Llama 3.3 70B), with retry/backoff + a bounded request queue |
| File Upload | Multer |
| Resume Parsing | pdf-parse |
| Speech | Web Speech API |
| Charts | Chart.js |
| Logging | pino (structured JSON) |
| Security | Helmet, express-rate-limit, custom NoSQL/XSS sanitization, hpp |
| PDF/CSV export | pdfkit, custom CSV writer |
| Testing | Jest + Supertest (backend), Vitest + React Testing Library (frontend) |
| Deployment | Vercel (frontend) + Render (backend) |

## Project Structure

```
Abhyas/
├── docs/                  # API reference, component guide, testing & deployment docs
├── backend/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── services/
│   ├── utils/
│   ├── config/
│   ├── scripts/           # ops scripts (e.g. backup-mongo.sh)
│   ├── __tests__/
│   └── server.js
└── frontend/
    ├── src/
    │   ├── pages/
    │   ├── components/    # includes co-located *.test.jsx files
    │   ├── hooks/
    │   ├── contexts/
    │   └── services/
    └── vite.config.js
```

## Local Setup

### Backend
Copy `backend/.env.example` to `backend/.env` and fill in your values (only
`MONGO_URI` and `JWT_SECRET` are required — everything else has a working
default; see the file for what each optional variable does):
```bash
cd backend
cp .env.example .env   # then edit .env
npm install
npm run dev
```

Run the backend test suite:
```bash
npm test
```

### Frontend
By default the frontend talks to `http://localhost:5000/api`. To point it
elsewhere (e.g. a deployed backend), create `frontend/.env` with:
```
VITE_API_URL=https://your-backend-url.com/api
```
Then:
```bash
cd frontend
npm install
npm run dev
```

Run the frontend test suite:
```bash
npm test
```

See [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) for production deployment,
CDN, and scaling guidance, and [`docs/TESTING.md`](./docs/TESTING.md) for
what the test suites cover and how to extend them.

## License

MIT
