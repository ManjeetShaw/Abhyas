# Testing Strategy

## Current state (honest baseline)

This codebase started with **zero automated tests**. As part of this production-readiness pass, a real, running test suite was added on both sides — not just described. Current numbers:

- **Backend**: 31 tests (Jest + Supertest), `cd backend && npm test`
- **Frontend**: 12 tests (Vitest + React Testing Library), `cd frontend && npm test`

This is a starting foundation, not full coverage. Below is what's tested, what's deliberately not, and the priority order for extending it.

## Backend (`backend/__tests__/`)

| File | Covers |
|---|---|
| `utils.test.js` | `retry()` backoff/give-up logic, `AsyncQueue` concurrency limiting, `AppError` factory methods, `normalizeError()` mapping (Mongoose validation/cast/duplicate-key errors → correct HTTP status) |
| `gamification.test.js` | XP awarding, streak increment/reset across simulated days, badge unlocking (including no-duplicate-badges), using a `Date` mock so the tests are deterministic regardless of when they run |
| `http.test.js` | Full HTTP-layer integration via Supertest against the real Express app: health check shape, security headers, 404 handling, request-id/version headers, auth validation messages (verified to exactly match controller messages), NoSQL injection is neutralized, RBAC blocks unauthenticated requests, public routes require no auth, rate-limit headers are present |

### A known, documented limitation

`http.test.js` mocks `mongoose.connect()` rather than using a real MongoDB, because this development environment cannot reach MongoDB's binary download servers (required by tools like `mongodb-memory-server`) — verified directly, not assumed; the download returns a 403 in this sandbox's network. Mongoose's query buffer timeout is shortened (`bufferTimeoutMS: 500`) so DB-touching routes fail fast with a 500 instead of hanging, which is enough to test **routing, auth, and validation** but **not actual query correctness**.

**For real CI**, replace the mock with one of:
- `mongodb-memory-server` (works fine outside this sandbox's network restrictions)
- A real MongoDB service container (e.g. GitHub Actions `services: mongo:` or a `docker-compose.test.yml`)

Either way, the existing tests keep working unmodified — only the `mongoose.connect` mock at the top of `http.test.js` needs to be removed/replaced.

### Backend — what's not covered yet (priority order)

1. **Controller-level tests against a real DB** — e.g. "starting an interview actually creates a document with the right fields," "submitAnswer actually updates the score." Needs real MongoDB (see above).
2. **AI service tests** — `aiService.js`'s prompt-building functions are pure and easily unit-testable (assert the prompt string contains expected role/company/difficulty text) without needing to call the real Groq API. Not yet done.
3. **Cache layer tests** — `utils/cache.js`'s `MemoryCache` (get/set/del/flush/TTL expiry/prefix deletion) is pure and fast to test; the `RedisCache` path needs a real or mocked Redis client.
4. **Rate limiter behavior** — verifying the 21st request in a window actually gets a 429, not just that headers are present.

## Frontend (`frontend/src/**/*.test.{js,jsx}`)

Co-located with the code they test (`Component.jsx` next to `Component.test.jsx`), which is the modern convention and keeps a test from silently going stale after a file move.

| File | Covers |
|---|---|
| `hooks/useDraftAutoSave.test.js` | Debounced localStorage writes, empty-value clears the draft, corrupted localStorage entries don't throw |
| `components/Skeleton.test.jsx` | Loading-skeleton components render the right structure/count/accessibility labels |
| `contexts/NotificationContext.test.jsx` | Toast creation, dismissal on click, and the "used outside provider" error case |

### Frontend — what's not covered yet (priority order)

1. **`AuthContext`** — signup/login/logout state transitions, the session-expiry redirect flow. Needs `api.js` mocked (e.g. `vi.mock("../services/api")`).
2. **Page-level tests for the highest-risk flows** — `InterviewRoom` (answer submission, bookmark toggle, draft restoration) and `StartInterview` (form validation) are the most complex/most-changed files and would benefit most from tests catching regressions.
3. **`ErrorBoundary`** — render a component that throws, assert the fallback UI appears (React Testing Library supports this with `console.error` suppressed, same pattern as the `NotificationContext` misuse test).
4. **`ScoreChart`** — Chart.js needs a canvas mock in jsdom (`jest-canvas-mock` or similar) to test without erroring; skipped for now rather than adding a mock-heavy test with low signal.

## Why Jest+Supertest / Vitest+RTL specifically

- **Jest** is the de facto standard for Node backends, and Supertest is the standard companion for testing Express apps at the HTTP layer without a real running server (it drives the app in-process).
- **Vitest** was chosen over Jest for the frontend because the project already uses Vite — Vitest shares Vite's config/transform pipeline, so tests run against the exact same JSX/ESM handling as the real dev/build process, with no separate Babel config to keep in sync.

## Running the suites

```bash
# Backend
cd backend
npm test              # runs once
# (no watch script configured — add "test:watch": "jest --watch" if desired)

# Frontend
cd frontend
npm test               # runs once (vitest run)
npx vitest             # interactive watch mode
```

## Adding to CI

Neither suite currently runs in CI (there is no CI configuration in this repo). A minimal GitHub Actions workflow:

```yaml
name: Test
on: [push, pull_request]
jobs:
  backend:
    runs-on: ubuntu-latest
    services:
      mongodb:
        image: mongo:7
        ports: ["27017:27017"]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: cd backend && npm ci && npm test
        env:
          MONGO_URI: mongodb://localhost:27017/abhyas_test
          JWT_SECRET: ci-test-secret

  frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20 }
      - run: cd frontend && npm ci && npm test && npm run build
```

Note the backend job above uses a real `mongo:7` service container — remove the `mongoose.connect` mock from `http.test.js` when wiring this up so the DB-touching tests actually exercise real query behavior instead of failing fast.
