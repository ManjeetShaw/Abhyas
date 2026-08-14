# Architecture & Design Principles

## Overall shape

This is a pragmatic MVC-style Express + React app, not a textbook Clean Architecture (Onion/Hexagonal) implementation with strict use-case/domain layers and dependency inversion at every boundary. That's a deliberate tradeoff for a codebase this size — introducing repository interfaces, use-case classes, and dependency injection containers would add real ceremony without a corresponding benefit at ~50 routes and a handful of models. What follows is what's actually true of the code, not an aspirational description.

## Backend structure

```
backend/
├── config/       # env validation, DB connection
├── controllers/  # request handling + business logic (thin-ish, not strictly separated from services)
├── middleware/   # cross-cutting concerns (auth, validation, security, rate limiting, errors)
├── models/       # Mongoose schemas — the closest thing to a "domain layer"
├── routes/       # URL → controller wiring, one file per resource
├── services/     # external-integration logic (AI provider calls)
├── utils/        # stateless helpers (retry, cache, logger, gamification rules, etc.)
└── server.js     # composition root — wires everything together
```

**What's modular here**: each resource (auth, resume, interview, bookmarks, career, admin, ...) has its own route file, and mostly its own controller file. Adding a new resource means adding a new route+controller pair and one line in `server.js` — it doesn't require touching unrelated files. `utils/gamification.js` is a good example of the pattern worth following elsewhere: pure functions operating on plain objects, zero framework/DB coupling, fully unit-testable without mocking Express or Mongoose (see `__tests__/gamification.test.js`).

**What's not separated**: controllers talk to Mongoose models directly rather than going through a repository abstraction. This means swapping MongoDB for another datastore would require touching every controller — an accepted tradeoff, not an oversight, since that swap is extremely unlikely for this app and the abstraction would be speculative.

## SOLID, applied pragmatically

- **Single Responsibility** — mostly honored at the file level (one controller file per resource, `utils/retry.js` does only retry logic, `utils/cache.js` only caching). `interviewController.js` is the biggest offender (interview lifecycle + stats + notes all in one file) since it grew incrementally; if it grows further, split stats/notes into their own controller.
- **Open/Closed** — the middleware pipeline (`server.js`) is the best example: `requireRole(minRole)` and the validators in `middleware/validators.js` are designed to be extended (new rules, new roles) without modifying existing ones.
- **Liskov / Interface Segregation** — less relevant in a mostly-functional Express codebase with minimal class hierarchies. The one real class hierarchy (`AppError` and its factory methods) is small and consistent.
- **Dependency Inversion** — deliberately *not* applied at the DB layer (see above). It *is* applied in `utils/monitoring.js` and `utils/cache.js` — both are called through a stable function interface (`reportError()`, `cache.get()/set()`) regardless of whether the underlying implementation is a no-op, Sentry, in-memory, or Redis. That pattern (stable interface, swappable implementation, fails open) is the one worth replicating if you add another external integration.

## Frontend structure

See [`COMPONENTS.md`](./COMPONENTS.md) for the directory layout and component inventory. The short version: Context API for state (no Redux — not warranted at this scale), route-based code splitting, and a flat `pages/` + `components/` split where `components/` holds things reused across ≥2 pages and `pages/` holds route-specific composition.

**Reusability in practice**: `Skeleton.jsx`'s exports (`SkeletonBlock`, `PageSkeleton`, `SkeletonList`, `SkeletonChart`) are used across Dashboard, InterviewHistory, Bookmarks, and the Suspense fallback for every lazy route — one implementation, five+ call sites, no copy-pasted loading-spinner markup anywhere in the codebase. `useDraftAutoSave` and `useInfiniteScroll` are similarly generic hooks with zero page-specific knowledge baked in, so they're reusable if/when other pages need the same behavior (a notes field with auto-save, a paginated list with infinite scroll).

## Where to look when extending this app

| I want to... | Look at |
|---|---|
| Add a new API resource | `routes/bookmarkRoutes.js` + `controllers/bookmarkController.js` — smallest complete example of the pattern |
| Add a new external integration (another AI provider, a payments API, etc.) | `utils/monitoring.js` — stable interface, optional dependency, fails open |
| Add a new frontend page | `docs/COMPONENTS.md`'s "Adding a New Page" checklist |
| Add a new admin capability | `controllers/adminController.js` + `routes/adminRoutes.js` — note every mutating action calls `recordAudit()` |
| Add validation for a new endpoint | `middleware/validators.js` — mirror the exact message the controller already returns for the same bad input, so adding validation is provably non-breaking |
