# Abhyas API Reference

Base URL: `http://localhost:5000/api` (dev) — every route below also exists under `/api/v1/...` as an identical alias (see [API Versioning](#api-versioning)).

## Conventions

- **Auth**: Session is a JWT stored in an `httpOnly` cookie (`token`), set on signup/login. Routes marked 🔒 require it — send requests with `credentials: 'include'` (fetch) or `withCredentials: true` (axios).
- **Errors**: Every error response is `{ "message": "human-readable reason" }`, with an optional `details` array (validation errors) and, outside production, `error`/`stack` for debugging. Status codes follow standard REST conventions (400 bad input, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict, 429 rate limited, 500 server error).
- **Pagination**: Endpoints that support it accept `?page=1&limit=10` (limit capped at 50–100 depending on endpoint) and return a `pagination: { page, limit, total, hasMore }` object alongside the data. Omitting these params returns the full/legacy result shape unchanged.
- **Rate limits**: General API — 300 req/15min/IP. Auth endpoints — 20 req/15min/IP+email. The AI-operation limiter (20 req/min/user) applies mount-wide to **all** of `/api/interview/*`, `/api/github/*`, and `/api/mentor/*` (not just the AI-calling ones — e.g. `GET /api/interview/:id` shares the same budget), plus route-level on `/api/resume/ats-score`, `/api/resume/optimize`, `/api/career/flashcards`, and `/api/career/study-plan`.

## API Versioning

Every route group is mounted at both `/api/<group>` (legacy) and `/api/v1/<group>` (versioned alias), serving identical behavior. New integrations should prefer `/api/v1/...`; existing clients calling unversioned paths are unaffected indefinitely.

---

## Auth — `/api/auth`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/signup` | — | `{ name, email, password }` → creates account, sets session cookie, returns `{ user }` |
| POST | `/login` | — | `{ email, password }` → sets session cookie, returns `{ user }` |
| POST | `/logout` | — | Clears session cookie |
| GET | `/me` | 🔒 | Returns `{ user }` (includes `gamification`, `role`, `organization`, `publicProfile`) |
| POST | `/forgot-password` | — | `{ email }` → sends reset email if the account exists (doesn't leak existence) |
| POST | `/reset-password/:token` | — | `{ password }` → resets password using the emailed token |
| PATCH | `/profile` | 🔒 | `{ name?, targetRole? }` → updates and returns `{ user }` |
| POST | `/change-password` | 🔒 | `{ currentPassword, newPassword }` |
| PATCH | `/public-profile` | 🔒 | `{ enabled }` → toggles the public candidate profile, generates a slug on first enable |

## Resume — `/api/resume`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/upload` | 🔒 | multipart `resume` file (PDF) → parses and stores extracted text |
| GET | `/` | 🔒 | Returns the current user's resume record |
| DELETE | `/` | 🔒 | Deletes the current user's resume |
| POST | `/ats-score` | 🔒 | `{ jobDescription }` → `{ score, missingKeywords, suggestions }` |
| POST | `/optimize` | 🔒 | `{ targetRole }` → AI resume-improvement suggestions (uses the uploaded resume) |

## Interview — `/api/interview`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/start` | 🔒 | `{ role, type, difficulty?, personality?, company?, codingRound?, retryTopics? }` → creates an interview + opening AI question |
| POST | `/:id/answer` | 🔒 | `{ answer, language? }` → scores the answer, returns next question or completion + `gamification` (if completed) |
| GET | `/` | 🔒 | List interviews. No params → full list (legacy). With `?page=&limit=` → paginated + `pagination` |
| GET | `/:id` | 🔒 | Full interview detail (all questions/answers/feedback) |
| GET | `/:id/transcript` | 🔒 | Plain-text Q&A transcript, suitable for download |
| GET | `/:id/scorecard` | 🔒 | Recruiter-style competency scorecard + hire recommendation |
| PATCH | `/:id/notes` | 🔒 | `{ notes }` → saves personal notes on the interview |
| GET | `/stats/summary` | 🔒 | `{ totalInterviews, completedInterviews, averageScore, topWeakAreas, scoreHistory, skillHeatmap, weeklyActivity }` |

## Bookmarks — `/api/bookmarks`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/` | 🔒 | `{ interviewId, questionId, note? }` → bookmark a question (idempotent per question) |
| GET | `/` | 🔒 | List all bookmarks for the current user |
| PATCH | `/:id` | 🔒 | `{ note }` → update a bookmark's note |
| DELETE | `/:id` | 🔒 | Remove a bookmark |

## Career / AI Tools — `/api/career`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/weak-topics` | 🔒 | Full weak-topic breakdown with occurrence counts |
| GET | `/readiness-score` | 🔒 | Deterministic 0–100 placement-readiness score + band + breakdown |
| GET | `/daily-challenge` | 🔒 | One AI flashcard per calendar day, cached |
| POST | `/flashcards` | 🔒 | `{ role, topics? }` → 8 AI-generated flashcards |
| POST | `/study-plan` | 🔒 | `{ role }` → 4-week personalized study plan + roadmap summary |

## GitHub Analysis — `/api/github`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/analyze` | 🔒 | `{ username }` → public GitHub profile summary (languages, stars, top repos). Set `GITHUB_TOKEN` env var for higher rate limits. |

## AI Mentor — `/api/mentor`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/ask` | 🔒 | `{ question }` → contextual AI career/interview advice |

## Feedback — `/api/feedback`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/` | 🔒 | `{ category?, message, rating? }` → submit product feedback |
| GET | `/mine` | 🔒 | List the current user's own submitted feedback |

## Feature Flags (public read) — `/api/feature-flags`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | 🔒 | `{ flags: { [key]: boolean } }` — resolved for the current user (rollout-aware) |

## Public Candidate Profile — `/api/public`

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/:slug` | — | Unauthenticated. Returns a curated subset (`name, targetRole, totalInterviews, averageScore, badges, longestStreak, memberSince`) only if the user opted in. |

## Organizations — `/api/organizations`

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/` | 🔒 | `{ name }` → creates an org, caller becomes `org_admin` |
| POST | `/join` | 🔒 | `{ joinCode }` → joins an existing org |
| GET | `/dashboard` | 🔒 org_admin+ | Aggregate stats for every member of the caller's org |

## Admin — `/api/admin` (all routes require `role: "admin"`)

| Method | Path | Description |
|---|---|---|
| GET | `/users?search=&role=&status=&page=&limit=` | Paginated user search |
| PATCH | `/users/:id` | `{ role?, status? }` → change role or suspend/reactivate |
| GET | `/analytics/usage` | Total/active/new/suspended user counts |
| GET | `/analytics/interviews` | Total/completed/avg score/by-type breakdown |
| GET | `/feedback` | All feedback, optional `?status=` filter |
| PATCH | `/feedback/:id` | `{ status?, adminNote? }` |
| GET | `/feature-flags` | All flags with full admin detail |
| PUT | `/feature-flags/:key` | `{ enabled, rolloutPercent?, description? }` → upsert |
| GET | `/audit-logs?page=&limit=` | Paginated audit trail of admin actions |
| GET | `/export/users.csv` | Downloads a CSV of all users |
| GET | `/export/platform-report.pdf` | Downloads a PDF summary report |

Every admin action (`user.suspend`, `featureFlag.update`, `export.users_csv`, etc.) is recorded in the audit log automatically.

## Health & Meta

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | — | `{ status, dependencies: { database, cache } }` — 200 if healthy, 503 if degraded |

---

## Authentication & Authorization Model

- **JWT in an `httpOnly` cookie** — not accessible to JS, mitigates XSS token theft. `JWT_EXPIRES_IN` (default 7d) controls session length.
- **Roles**: `user` (default) → `org_admin` → `admin`, enforced via `requireRole(minRole)` middleware server-side on every gated route — the frontend hiding a nav link is a UX convenience only, never the actual security boundary.
- **Suspended accounts** are rejected at the `protect` middleware level (403) regardless of a still-valid token.

## Error Response Examples

```json
// 400 — validation
{ "message": "Role and interview type are required" }

// 401 — expired/invalid session
{ "message": "Not authorized, token invalid" }

// 403 — insufficient role
{ "message": "You do not have permission to perform this action" }

// 429 — rate limited
{ "message": "Too many requests, please try again later" }

// 500 — server error (production hides internals)
{ "message": "Server error", "requestId": "..." }
```

Every response also carries an `X-Request-Id` header — include it when reporting a bug so the corresponding server log line can be found.
