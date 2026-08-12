/**
 * Environment validation — runs once at boot. Fails fast with a clear,
 * actionable message instead of letting the app start in a broken state
 * (e.g. no JWT_SECRET) and fail mysteriously on the first request.
 *
 * Only variables the existing codebase already requires to function are
 * marked "required". Everything else stays optional so behavior for
 * deployments that don't set the new optional infra vars is unchanged.
 */
const REQUIRED = ["MONGO_URI", "JWT_SECRET"];

const OPTIONAL_WITH_DEFAULTS = {
  PORT: "5000",
  NODE_ENV: "development",
  CLIENT_URL: "http://localhost:5173",
  JWT_EXPIRES_IN: "7d",
  LOG_LEVEL: undefined, // derived from NODE_ENV in logger.js if unset
  API_VERSION: "v1",
  RATE_LIMIT_WINDOW_MS: "900000", // 15 min
  RATE_LIMIT_MAX: "300",
  AUTH_RATE_LIMIT_MAX: "20",
  REDIS_URL: undefined, // caching falls back to in-memory when unset
  CACHE_TTL_SECONDS: "60",
};

function validateEnv({ exitOnFailure = true } = {}) {
  const missing = REQUIRED.filter((key) => !process.env[key] || !process.env[key].trim());

  for (const [key, fallback] of Object.entries(OPTIONAL_WITH_DEFAULTS)) {
    if ((process.env[key] === undefined || process.env[key] === "") && fallback !== undefined) {
      process.env[key] = fallback;
    }
  }

  if (missing.length > 0) {
    const message =
      `Missing required environment variable(s): ${missing.join(", ")}.\n` +
      `Set them in your .env file (see .env.example) before starting the server.`;
    // eslint-disable-next-line no-console
    console.error(`\n[ENV VALIDATION FAILED]\n${message}\n`);
    if (exitOnFailure) {
      process.exit(1);
    } else {
      throw new Error(message);
    }
  }

  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 16 && process.env.NODE_ENV === "production") {
    // eslint-disable-next-line no-console
    console.warn(
      "[ENV WARNING] JWT_SECRET is shorter than 16 characters. Use a longer, random secret in production."
    );
  }

  return { ok: missing.length === 0, missing };
}

module.exports = { validateEnv, REQUIRED, OPTIONAL_WITH_DEFAULTS };
