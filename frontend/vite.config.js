import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// VITE_BASE lets you point built asset URLs at a CDN (e.g.
// "https://cdn.example.com/abhyas/") without changing any code — Vite
// prefixes every emitted <script>/<link>/asset URL with this value.
// Left as "/" (default) for normal same-origin hosting.
const base = process.env.VITE_BASE || "/";

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // Only takes effect in production builds — dev keeps hot reload
      // working exactly as before, no service worker interference.
      devOptions: { enabled: false },
      includeAssets: ["apple-touch-icon.png"],
      manifest: {
        name: "Abhyas — Your Interview Co-Pilot",
        short_name: "Abhyas",
        description: "Practice mock interviews with an AI interviewer.",
        theme_color: "#6c5ce7",
        background_color: "#0f1115",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Cache the app shell (JS/CSS/HTML) for offline access. API calls
        // are never cached here — interview data must always be fresh, so
        // network requests to /api/* are intentionally left untouched
        // (default network-only behavior) rather than served stale.
        globPatterns: ["**/*.{js,css,html,svg,png,ico}"],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  server: {
    port: 5173,
  },
  build: {
    // CDN-ready: content-hashed filenames (Vite default) grouped into a
    // predictable, cacheable directory layout so a CDN/reverse proxy can
    // set long max-age + immutable on everything under assets/.
    assetsDir: "assets",
    sourcemap: false,
    rollupOptions: {
      output: {
        // Code splitting: separate vendor chunks so a change to app code
        // doesn't invalidate the (much larger, rarely-changing) React/
        // charting library cache entries for returning visitors.
        manualChunks: {
          "vendor-react": ["react", "react-dom", "react-router-dom"],
          "vendor-charts": ["chart.js"],
        },
      },
    },
  },
});
