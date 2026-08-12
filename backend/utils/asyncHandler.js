/**
 * Wraps an async Express handler so any thrown error or rejected promise is
 * forwarded to next(err) instead of crashing the process or hanging the
 * request. Existing controllers already catch their own errors and return
 * responses directly, so wrapping them with this is a no-op for them — it
 * only matters for new code (or the rare uncaught edge case) that doesn't.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
