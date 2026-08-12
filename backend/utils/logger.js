const pino = require("pino");

const isProd = process.env.NODE_ENV === "production";
const level = process.env.LOG_LEVEL || (isProd ? "info" : "debug");

// In production we emit plain JSON lines (ideal for log aggregators like
// CloudWatch/Datadog/ELK). In development we pretty-print if pino-pretty is
// available, but we never let a missing dev-only dependency crash the app.
let transport;
if (!isProd) {
  try {
    require.resolve("pino-pretty");
    transport = {
      target: "pino-pretty",
      options: { colorize: true, translateTime: "HH:MM:ss", ignore: "pid,hostname" },
    };
  } catch {
    transport = undefined; // fall back to plain JSON logs
  }
}

const logger = pino({
  level,
  transport,
  base: { service: "abhyas-backend", env: process.env.NODE_ENV || "development" },
  redact: {
    // Never let secrets/PII leak into logs even if someone logs a whole
    // req.body or user object by mistake.
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "password",
      "*.password",
      "token",
      "*.token",
      "req.body.password",
      "req.body.currentPassword",
      "req.body.newPassword",
    ],
    censor: "[REDACTED]",
  },
});

module.exports = logger;
