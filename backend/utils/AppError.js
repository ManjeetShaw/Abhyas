/**
 * AppError — a known, expected operational error (bad input, not found,
 * unauthorized, etc.) as opposed to a programming/bug error.
 *
 * Kept intentionally close to the app's existing error shape
 * (`{ message }`, sometimes `{ message, error }`) so existing frontend
 * error handling keeps working unmodified.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, details) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.isOperational = true;
    if (details !== undefined) this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message, details) {
    return new AppError(message, 400, details);
  }
  static unauthorized(message = "Not authorized") {
    return new AppError(message, 401);
  }
  static forbidden(message = "Forbidden") {
    return new AppError(message, 403);
  }
  static notFound(message = "Resource not found") {
    return new AppError(message, 404);
  }
  static conflict(message) {
    return new AppError(message, 409);
  }
  static tooManyRequests(message = "Too many requests, please try again later") {
    return new AppError(message, 429);
  }
}

module.exports = AppError;
