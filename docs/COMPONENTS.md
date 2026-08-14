# Frontend Component Guide

React + Vite. Route-based code splitting (`React.lazy`), Context API for cross-cutting state (no Redux/Zustand — the app's state needs don't warrant it), plain CSS with custom properties for theming (no CSS framework).

## Directory Structure

```
src/
├── components/     # Reusable, presentational-first building blocks
├── contexts/       # App-wide state via React Context
├── hooks/          # Reusable stateful logic
├── layouts/         # Route-level layout shells
├── pages/          # One file per route (see App.jsx for the route map)
└── services/       # API client
```

## Contexts (state layer)

| Context | Provides | Depends on |
|---|---|---|
| `NotificationContext` | `useNotify()` — toast notifications | none |
| `AuthContext` | `useAuth()` — `{ user, loading, signup, login, logout, updateProfile, changePassword, refreshUser }` | `NotificationContext` (for session-expiry toasts) |
| `FeatureFlagContext` | `useFeatureFlag(key)` — resolved boolean per flag | `AuthContext` |

**Provider nesting matters** — see `App.jsx`: `NotificationProvider > AuthProvider > FeatureFlagProvider`. If you add a context that depends on another via a hook, it must be nested *inside* its dependency's provider, or the hook call throws at runtime with no compile-time warning. When adding a new context, grep the existing three for the pattern before assuming order doesn't matter.

## Key Reusable Components

| Component | Purpose |
|---|---|
| `ErrorBoundary` | Class component catching render-time crashes. Used both at the app root (`main.jsx`) and per-route (`AppLayout.jsx`, keyed by `location.pathname` so it auto-resets on navigation). |
| `Skeleton.jsx` (`SkeletonBlock`, `PageSkeleton`, `SkeletonList`, `SkeletonChart`) | Loading placeholders. `PageSkeleton` is the `Suspense` fallback for every lazy route. |
| `LazyImage` | `<img>` replacement with lazy loading + skeleton placeholder while loading. Not currently used by any page (the app has no user images yet) — wire it in when one is added instead of reinventing lazy-loading. |
| `ScoreChart` | Chart.js line chart of score history. Wrapped in `React.memo`; derives chart data via `useMemo` keyed on the `data` prop. |
| `Sidebar` / `Topbar` | App shell chrome. Both memoized. `Sidebar` reads `user.role` to conditionally show "Organization"/"Admin" links — this is a UX convenience only; the actual access control is server-side RBAC. |

## Hooks

| Hook | Purpose |
|---|---|
| `useTheme` | Dark/light mode, persisted, toggles `data-theme` on `<html>` |
| `useVoice` | Web Speech API wrapper (speech-to-text answers, text-to-speech questions) |
| `useKeyboardShortcuts(map, opts)` | Global shortcuts, auto-ignored while typing in a form field |
| `useInfiniteScroll({ onIntersect, enabled })` | IntersectionObserver-based "load more" trigger |
| `useDraftAutoSave(key, value)` + `loadDraft`/`clearDraft` | Debounced localStorage draft persistence (used for interview answer crash-recovery) |

## Pages

Every page under `pages/` maps 1:1 to a route in `App.jsx`. All pages except `Landing`, `Login`, and `Signup` are lazy-loaded (see `App.jsx` for the rationale — those three are the first-paint pages for most visitors).

Notable ones:
- **`InterviewRoom.jsx`** — the most complex page: live Q&A loop, voice mode, coding-round editor, bookmarking, notes, transcript download, draft auto-save, gamification toasts. If you're touching interview flow, start here.
- **`AiTools.jsx`** and **`AdminDashboard.jsx`** — tabbed single-file pages (multiple sub-components defined in the same file) rather than split into many small files. This was a deliberate tradeoff for this codebase's size — if a tab's logic grows significantly, extract it to its own file under `components/`.
- **`PublicProfile.jsx`** — the only page rendered *outside* `AppLayout` besides the pre-auth pages; no sidebar/topbar, no auth required.

## Styling Conventions

- CSS custom properties in `index.css` (`--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--border`, etc.) — always theme via these, never hardcode colors, so dark/light mode stays consistent.
- Shared utility classes: `.panel`, `.page-container`, `.page-header`, `.badge`, `.error-banner`, `.info-banner`, `.tab-bar`/`.tab-btn`, `.stat-grid`/`.stat-card`, `.data-table`, `.empty-state`.
- New CSS variables introduced by later features (`Skeleton.css`, `NotificationContext.css`) always include a fallback value (`var(--surface, #181a21)`) so they degrade gracefully if a variable name ever changes.

## Adding a New Page — Checklist

1. Create `pages/YourPage.jsx`.
2. Lazy-import it in `App.jsx`: `const YourPage = lazy(() => import("./pages/YourPage"));`
3. Add a `<Route>` — inside the `<Route element={<AppLayout />}>` block if it needs the sidebar/auth, outside it if not (see `PublicProfile`).
4. If it needs a nav entry, add it to `Sidebar.jsx`'s `NAV_ITEMS` (or `roleItems` if role-gated).
5. Run `npm run build` before considering it done — `vite build` catches JSX/import errors that `npm run dev` sometimes doesn't surface immediately.
