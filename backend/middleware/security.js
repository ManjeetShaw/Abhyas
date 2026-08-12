const helmet = require("helmet");
const hpp = require("hpp");
const { filterXSS } = require("xss");

/**
 * Security headers via Helmet. This is a JSON API (no server-rendered HTML,
 * no inline scripts to allow), so we disable CSP's default directives that
 * are meant for browser-rendered pages and would otherwise need constant
 * tuning; the remaining Helmet defaults (X-Content-Type-Options,
 * X-Frame-Options, Strict-Transport-Security, etc.) all apply.
 */
const securityHeaders = helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" }, // resumes/API consumed from a different origin (frontend)
});

/**
 * Recursively strips Mongo operator keys ($gt, $where, ...) and dotted keys
 * from req.body/query/params to prevent NoSQL injection, without needing
 * the (Express-5-incompatible) auto-mutating mode of express-mongo-sanitize.
 * Values are new objects assigned back onto the request, which is safe on
 * both Express 4 and 5.
 */
function stripMongoOperators(input) {
  if (Array.isArray(input)) {
    return input.map(stripMongoOperators);
  }
  if (input && typeof input === "object" && !(input instanceof Date)) {
    const clean = {};
    for (const [key, value] of Object.entries(input)) {
      if (key.startsWith("$") || key.includes(".")) continue; // drop dangerous keys
      clean[key] = stripMongoOperators(value);
    }
    return clean;
  }
  return input;
}

/**
 * Recursively escapes/strips potentially dangerous HTML/script content from
 * string fields (defense-in-depth XSS protection for any value that later
 * gets rendered as HTML by a client — the API itself doesn't render HTML).
 * Numbers, booleans, ObjectIds, Dates, etc. pass through untouched.
 */
function sanitizeStrings(input) {
  if (typeof input === "string") {
    return filterXSS(input, { whiteList: {}, stripIgnoreTag: true, stripIgnoreTagBody: ["script"] });
  }
  if (Array.isArray(input)) {
    return input.map(sanitizeStrings);
  }
  if (input && typeof input === "object" && !(input instanceof Date)) {
    const clean = {};
    for (const [key, value] of Object.entries(input)) {
      clean[key] = sanitizeStrings(value);
    }
    return clean;
  }
  return input;
}

/**
 * Applies both defenses to body/query/params. Fields that legitimately
 * contain free-form text (e.g. interview answers, resume text) are
 * sanitized against script injection but not truncated or rejected, so
 * existing functionality is unaffected — this only strips content that was
 * never valid input to begin with (Mongo operators, <script> tags).
 */
const sanitizeInput = (req, _res, next) => {
  if (req.body) req.body = sanitizeStrings(stripMongoOperators(req.body));
  if (req.params) req.params = sanitizeStrings(stripMongoOperators(req.params));
  // req.query is a getter-only property on some Express/Node versions;
  // mutate its keys in place instead of reassigning the object itself.
  if (req.query) {
    const cleaned = sanitizeStrings(stripMongoOperators(req.query));
    for (const key of Object.keys(req.query)) delete req.query[key];
    Object.assign(req.query, cleaned);
  }
  next();
};

// HTTP Parameter Pollution protection (?role=A&role=B -> keeps last value)
const preventParamPollution = hpp();

module.exports = { securityHeaders, sanitizeInput, preventParamPollution };
