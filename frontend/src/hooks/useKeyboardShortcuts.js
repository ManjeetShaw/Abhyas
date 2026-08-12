import { useEffect } from "react";

/**
 * Registers global keyboard shortcuts. `shortcuts` is a map of key -> handler,
 * e.g. { "n": () => navigate("/interview/new"), "?": () => setShowHelp(true) }.
 * Automatically ignored while the user is typing in an input/textarea/
 * contentEditable element, so it never interferes with normal typing
 * (e.g. typing "n" in the interview answer box won't trigger "new interview").
 */
export default function useKeyboardShortcuts(shortcuts, { enabled = true } = {}) {
  useEffect(() => {
    if (!enabled) return undefined;

    const handler = (e) => {
      const target = e.target;
      const isTyping =
        target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if (isTyping) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return; // don't hijack browser/OS shortcuts

      const key = e.key.toLowerCase();
      const handlerFn = shortcuts[key];
      if (handlerFn) {
        e.preventDefault();
        handlerFn(e);
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, JSON.stringify(Object.keys(shortcuts))]);
}
