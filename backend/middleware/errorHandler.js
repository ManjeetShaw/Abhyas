const logger = require("../utils/logger");
const { reportError } = require("../utils/monitoring");

/**
 * 404 handler — identical response shape to the original inline handler in
 * server.js, just extracted so it can be reused/tested in isolation.
 */
const notFoundHandler = (req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
};

/**
 * Normalizes assorted error types (Mongoose validation/cast/duplicate-key,
 * JWT errors, Multer errors, our own AppError, and plain Errors thrown by
 * existing controllers) into a consistent { message, status } pair.
 *
 * Every existing controller already catches its own errors and calls
 * res.status(...).json({ message }) directly, so for the current codebase
 * this middleware mainly acts as a safety net for anything that slips
 * through (programming errors, async code not wrapped in try/catch,
 * middleware-level errors like CORS/rate-limit/validation). The response
 * shape for those cases matches what controllers already return, so
 * existing frontend error handling (which reads `err.response.data.message`)
 * keeps working unmodified.
 */
function normalizeError(err) {
  // Mongoose validation error
  if (err.name === "ValidationError" && err.errors) {
    const details = Object.values(err.errors).map((e) => e.message);
    return { status: 400, message: details[0] || "Validation failed", details };
  }

  // Mongoose bad ObjectId
  if (err.name === "CastError") {
    return { status: 400, message: `Invalid value for field '${err.path}'` };
  }

  // Mongo duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "field";
    return { status: 409, message: `A record with this ${field} already exists` };
  }

  // JWT errors (only reachable if something bypasses authMiddleware's own try/catch)
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    return { status: 401, message: "Not authorized, token invalid" };
  }

  // Multer upload errors
  if (err.name === "MulterError") {
    const messages = {
      LIMIT_FILE_SIZE: "File is too large (max 5MB)",
      LIMIT_UNEXPECTED_FILE: "Unexpected file field",
    };
    return { status: 400, message: messages[err.code] || err.message };
  }

  // Our own operational errors
  if (err.isOperational) {
    return { status: err.statusCode || 400, message: err.message, details: err.details };
  }

  // CORS rejection thrown from server.js's origin callback
  if (typeof err.message === "string" && err.message.includes("not allowed by CORS")) {
    return { status: 403, message: "Origin not allowed" };
  }

  // Fallback — unexpected/programming error
  return { status: err.status || err.statusCode || 500, message: err.message || "Server error" };
}

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, _next) => {
  const { status, message, details } = normalizeError(err);
  const isServerError = status >= 500;

  const logPayload = {
    requestId: req.id,
    method: req.method,
    path: req.originalUrl,
    status,
    userId: req.user?.id,
  };

  if (isServerError) {
    logger.error({ ...logPayload, err }, message);
    reportError(err, logPayload);
  } else {
    logger.warn(logPayload, message);
  }

  const body = { message: isServerError && process.env.NODE_ENV === "production" ? "Server error" : message };
  if (details) body.details = details;
  // Preserve the legacy `error` field some controllers already send, only
  // in non-production, for easier debugging without leaking internals.
  if (isServerError && process.env.NODE_ENV !== "production") {
    body.error = err.message;
    body.stack = err.stack;
  }
  if (req.id) body.requestId = req.id;

  res.status(status).json(body);
};

module.exports = { errorHandler, notFoundHandler, normalizeError };
