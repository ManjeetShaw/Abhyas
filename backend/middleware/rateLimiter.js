const rateLimit = require("express-rate-limit");
const { ipKeyGenerator } = require("express-rate-limit");
const AppError = require("../utils/AppError");

const windowMs = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;

/**
 * Shared error shape ({ message }) so a rate-limited request looks like any
 * other 429 the frontend might already handle generically.
 */
const handler = (req, res, next) => {
  next(AppError.tooManyRequests("Too many requests, please try again later"));
};

// General limiter — applied to all /api routes.
const generalLimiter = rateLimit({
  windowMs,
  max: Number(process.env.RATE_LIMIT_MAX) || 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
  skip: (req) => req.path === "/api/health" || req.path === "/api/v1/health",
});

// Tighter limiter for auth endpoints (brute-force / credential-stuffing protection).
const authLimiter = rateLimit({
  windowMs,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX) || 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
  // Rate-limit by email+IP where available so one user retrying a wrong
  // password doesn't get everyone behind the same NAT/proxy locked out.
  keyGenerator: (req, res) => `${ipKeyGenerator(req, res)}:${(req.body && req.body.email) || ""}`,
});

// AI-heavy operations (interview start/answer) are expensive (LLM calls) —
// limit more aggressively per user to protect upstream AI provider quota
// and keep the request queue (see utils/aiQueue.js) from backing up.
const aiOperationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: Number(process.env.AI_RATE_LIMIT_MAX) || 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler,
  keyGenerator: (req, res) => req.user?.id || ipKeyGenerator(req, res),
});

module.exports = { generalLimiter, authLimiter, aiOperationLimiter };
