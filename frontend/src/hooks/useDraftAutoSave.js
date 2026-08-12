import { useEffect, useRef } from "react";

const PREFIX = "abhyas:draft:";

/**
 * Auto-saves `value` to localStorage under a stable key, debounced so
 * every keystroke doesn't hit storage. Provides `loadDraft`/`clearDraft`
 * for the caller to restore on mount and clear after a successful submit.
 *
 * This is real browser localStorage in the user's own browser — not the
 * Claude Artifacts sandbox restriction, which doesn't apply to this
 * standalone deployed application.
 */
export function useDraftAutoSave(key, value, { debounceMs = 800 } = {}) {
  const timerRef = useRef(null);

  useEffect(() => {
    if (!key) return undefined;
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      try {
        if (value && value.trim()) {
          localStorage.setItem(PREFIX + key, JSON.stringify({ value, savedAt: Date.now() }));
        } else {
          localStorage.removeItem(PREFIX + key);
        }
      } catch {
        // localStorage can throw (private browsing, quota exceeded, etc.)
        // — auto-save is a nice-to-have, never let it break the page.
      }
    }, debounceMs);
    return () => clearTimeout(timerRef.current);
  }, [key, value, debounceMs]);
}

export function loadDraft(key) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.value || null;
  } catch {
    return null;
  }
}

export function clearDraft(key) {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {
    // ignore
  }
}
