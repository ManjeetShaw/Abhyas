import { memo } from "react";
import "./Skeleton.css";

/**
 * Building block — a single pulsing placeholder bar/box. Compose the
 * exported variants below rather than using this directly in pages.
 */
export const SkeletonBlock = memo(function SkeletonBlock({ width = "100%", height = "1rem", radius = "8px", style }) {
  return (
    <span
      className="skeleton-block"
      style={{ width, height, borderRadius: radius, ...style }}
      aria-hidden="true"
    />
  );
});

/** Full-page loading fallback, used as the React.lazy/Suspense fallback for route-level code splitting. */
export const PageSkeleton = memo(function PageSkeleton() {
  return (
    <div className="page-container" aria-busy="true" aria-label="Loading page">
      <SkeletonBlock width="220px" height="1.75rem" style={{ marginBottom: "1.5rem" }} />
      <SkeletonBlock height="140px" style={{ marginBottom: "1rem" }} />
      <SkeletonBlock height="140px" style={{ marginBottom: "1rem" }} />
      <SkeletonBlock height="140px" />
    </div>
  );
});

/** A single list-item-shaped placeholder, e.g. for interview history rows. */
export const SkeletonListItem = memo(function SkeletonListItem() {
  return (
    <div className="skeleton-list-item" aria-hidden="true">
      <div style={{ flex: 1 }}>
        <SkeletonBlock width="40%" height="1.1rem" style={{ marginBottom: "0.5rem" }} />
        <SkeletonBlock width="60%" height="0.8rem" />
      </div>
      <SkeletonBlock width="70px" height="1.5rem" radius="999px" />
    </div>
  );
});

/** A vertical stack of `count` list-item skeletons. */
export const SkeletonList = memo(function SkeletonList({ count = 5 }) {
  return (
    <div className="interview-list" aria-busy="true" aria-label="Loading list">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonListItem key={i} />
      ))}
    </div>
  );
});

/** Chart-shaped placeholder for dashboard score chart while data loads. */
export const SkeletonChart = memo(function SkeletonChart() {
  return <SkeletonBlock height="220px" aria-label="Loading chart" />;
});
