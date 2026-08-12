import { useEffect, useRef } from "react";

/**
 * Calls `onIntersect` when the returned `sentinelRef` element scrolls into
 * view — the standard "load more" trigger for infinite-scroll lists.
 * Skips entirely when `enabled` is false (e.g. no more pages, or a request
 * already in flight) so it never fires duplicate loads.
 */
export default function useInfiniteScroll({ onIntersect, enabled = true, rootMargin = "200px" }) {
  const sentinelRef = useRef(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const node = sentinelRef.current;
    if (!node) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) onIntersect();
      },
      { rootMargin }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [onIntersect, enabled, rootMargin]);

  return sentinelRef;
}
