import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Deliberately independent from vite.config.js rather than merging it —
// the PWA plugin in vite.config.js does production-build-only filesystem
// work (service worker generation) that has no business running during
// `vitest run`, and would only slow down/complicate the test config for
// no benefit.
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: "./src/test/setup.js",
  },
});
