import axios from "axios";

// In dev, this defaults to the local backend. In production, set
// VITE_API_URL in your hosting provider's environment variables
// (e.g. Vercel) to your deployed backend's URL, e.g.
// https://your-backend.onrender.com/api
const baseURL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL,
  withCredentials: true,
});

// --- Session management --------------------------------------------------
// Lets AuthContext register a callback for "the server just told us our
// session is no longer valid" (expired/invalid token), so the app can
// clear local user state and redirect to login with a clear message,
// instead of leaving the UI stuck showing stale data behind failed
// requests. Kept as a simple settable callback (rather than importing
// AuthContext here) to avoid a circular import between api.js and the
// context that itself imports api.js.
let onSessionExpired = null;
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

// Endpoints where a 401 is an expected, normal outcome (wrong password,
// checking auth state on first load) rather than "a previously valid
// session just expired" — these should never trigger the global handler.
const AUTH_FLOW_PATHS = ["/auth/login", "/auth/signup", "/auth/me", "/auth/forgot-password", "/auth/reset-password"];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || "";
    const isAuthFlowRequest = AUTH_FLOW_PATHS.some((p) => url.includes(p));

    if (status === 401 && !isAuthFlowRequest && onSessionExpired) {
      onSessionExpired();
    }

    return Promise.reject(error);
  }
);

export default api;
