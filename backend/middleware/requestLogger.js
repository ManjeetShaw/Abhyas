const crypto = require("crypto");
const pinoHttp = require("pino-http");
const logger = require("../utils/logger");

/**
 * Structured request/response logging with a correlation id on every
 * request (req.id), echoed back as an X-Request-Id response header so it
 * can be correlated with client-side error reports and log aggregators.
 */
const requestLogger = pinoHttp({
  logger,
  genReqId: (req, res) => {
    const existing = req.headers["x-request-id"];
    const id = existing || crypto.randomUUID();
    res.setHeader("X-Request-Id", id);
    return id;
  },
  customLogLevel: (req, res, err) => {
    if (err || res.statusCode >= 500) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
  // Keep logs lean — avoid dumping full bodies (may contain passwords/PII).
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
  autoLogging: {
    ignore: (req) => req.url === "/api/health" || req.url === "/api/v1/health",
  },
});

module.exports = requestLogger;
