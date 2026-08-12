import { memo, useState } from "react";
import { SkeletonBlock } from "./Skeleton";

/**
 * Drop-in <img> replacement for any future image content (avatars, resume
 * previews, company logos, etc.). Not used by any existing page today (the
 * app currently has no user-facing images), but wired up so new features
 * get lazy-loading, layout-stable sizing, and CDN-friendly `src` handling
 * for free instead of every future image needing this boilerplate re-added.
 *
 * - `loading="lazy"` + native `decoding="async"` defer offscreen images
 * - A skeleton placeholder occupies the final size before the image loads,
 *   preventing layout shift
 * - `src` is passed through as-is, so pointing `VITE_ASSET_BASE` at a CDN
 *   and prefixing image paths with it "just works" without touching this
 *   component
 */
function LazyImage({ src, alt, width, height, className, style, ...rest }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <span
      className={className}
      style={{ position: "relative", display: "inline-block", width, height, ...style }}
    >
      {!loaded && (
        <SkeletonBlock width={width || "100%"} height={height || "100%"} style={{ position: "absolute", inset: 0 }} />
      )}
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        style={{ opacity: loaded ? 1 : 0, transition: "opacity 0.2s ease", width, height, display: "block" }}
        {...rest}
      />
    </span>
  );
}

export default memo(LazyImage);
