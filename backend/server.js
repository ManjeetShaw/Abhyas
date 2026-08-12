require("dotenv").config();
const { validateEnv } = require("./config/env");

// Validate env and populate defaults for optional vars BEFORE anything else
// (including dotenv-dependent modules like the logger) reads process.env.
validateEnv();

const dns = require("node:dns");
// Some networks/OS DNS resolvers don't reliably resolve MongoDB Atlas's
// SRV records. Pointing Node directly at public DNS avoids ECONNREFUSED
// errors on `mongodb+srv://` URIs.
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const compression = require("compression");
const mongoose = require("mongoose");

const connectDB = require("./config/db");
const logger = require("./utils/logger");
const { getCache } = require("./utils/cache");
const requestLogger = require("./middleware/requestLogger");
const { securityHeaders, sanitizeInput, preventParamPollution } = require("./middleware/security");
const { generalLimiter, authLimiter, aiOperationLimiter } = require("./middleware/rateLimiter");
const { errorHandler, notFoundHandler } = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const resumeRoutes = require("./routes/resumeRoutes");
const interviewRoutes = require("./routes/interviewRoutes");
const bookmarkRoutes = require("./routes/bookmarkRoutes");
const careerRoutes = require("./routes/careerRoutes");
const githubRoutes = require("./routes/githubRoutes");
const mentorRoutes = require("./routes/mentorRoutes");
const adminRoutes = require("./routes/adminRoutes");
const orgRoutes = require("./routes/orgRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const publicRoutes = require("./routes/publicRoutes");
const featureFlagRoutes = require("./routes/featureFlagRoutes");

const app = express();

// Trust the first proxy hop (Render/Vercel/nginx/etc.) so req.ip and
// rate-limiting reflect the real client IP instead of the proxy's.
app.set("trust proxy", 1);

// --- Core middleware -----------------------------------------------------
app.use(requestLogger);
app.use(securityHeaders);
app.use(compression());
app.use(express.json());
app.use(cookieParser());

// CLIENT_URL can be a comma-separated list, e.g.
// "https://abhyas.binarybuilds.online,https://abhyas-seven.vercel.app"
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser requests (no origin header) and any listed origin
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    credentials: true,
  })
);

app.use(sanitizeInput);
app.use(preventParamPollution);
app.use(generalLimiter);
app.use((req, res, next) => {
  res.setHeader("X-API-Version", process.env.API_VERSION || "v1");
  next();
});

// --- Health check ----------------------------------------------------------
// Kept at the unversioned, unauthenticated path load balancers/orchestrators
// (Render, Docker, k8s) expect, with additive fields only — existing
// consumers checking `status`/`service` keep working unmodified.
const healthCheck = async (_req, res) => {
  const dbState = mongoose.connection.readyState; // 0=disconnected,1=connected,2=connecting,3=disconnecting
  const dbStatus = ["disconnected", "connected", "connecting", "disconnecting"][dbState] || "unknown";
  const cache = getCache();

  let cacheOk = true;
  try {
    await cache.set("__health_check__", "1", 5);
  } catch {
    cacheOk = false;
  }

  const healthy = dbState === 1;
  res.status(healthy ? 200 : 503).json({
    status: healthy ? "ok" : "degraded",
    service: "abhyas-backend",
    version: process.env.API_VERSION || "v1",
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    dependencies: {
      database: dbStatus,
      cache: { backend: cache.backend, ok: cacheOk },
    },
  });
};
app.get("/api/health", healthCheck);
app.get("/api/v1/health", healthCheck);

// --- API routes ------------------------------------------------------------
// Auth endpoints get a stricter rate limit (brute-force protection).
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/resume", resumeRoutes);
// Interview start/answer calls an LLM — extra limiter to protect AI quota.
app.use("/api/interview", aiOperationLimiter, interviewRoutes);
app.use("/api/bookmarks", bookmarkRoutes);
app.use("/api/career", careerRoutes);
app.use("/api/github", aiOperationLimiter, githubRoutes);
app.use("/api/mentor", aiOperationLimiter, mentorRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/organizations", orgRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/feature-flags", featureFlagRoutes);

// API versioning: /api/v1/* is an explicit alias for the same routers as
// the legacy unversioned /api/* paths. Existing clients calling /api/*
// keep working exactly as before; new/updated clients can move to /api/v1/*
// at their own pace with zero server-side behavior difference today.
app.use("/api/v1/auth", authLimiter, authRoutes);
app.use("/api/v1/resume", resumeRoutes);
app.use("/api/v1/interview", aiOperationLimiter, interviewRoutes);
app.use("/api/v1/bookmarks", bookmarkRoutes);
app.use("/api/v1/career", careerRoutes);
app.use("/api/v1/github", aiOperationLimiter, githubRoutes);
app.use("/api/v1/mentor", aiOperationLimiter, mentorRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/organizations", orgRoutes);
app.use("/api/v1/feedback", feedbackRoutes);
app.use("/api/v1/public", publicRoutes);
app.use("/api/v1/feature-flags", featureFlagRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const { reportError } = require("./utils/monitoring");

// --- Process-level safety nets ----------------------------------------------
process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "Unhandled promise rejection");
  reportError(reason instanceof Error ? reason : new Error(String(reason)), { type: "unhandledRejection" });
});
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception — shutting down");
  reportError(err, { type: "uncaughtException" });
  // An uncaught synchronous exception can leave the process in an unknown
  // state; exit and let the process manager restart cleanly rather than
  // keep serving from a potentially corrupted in-memory state.
  process.exit(1);
});

const PORT = process.env.PORT || 5000;
let server;

const start = async () => {
  await connectDB();
  server = app.listen(PORT, () => logger.info(`Abhyas backend running on port ${PORT}`));
};

// Graceful shutdown: stop accepting new connections, let in-flight requests
// finish, close the DB connection, then exit. Container orchestrators
// (Docker/k8s) send SIGTERM before killing a container — handling it avoids
// dropping in-flight requests during deploys/restarts.
const shutdown = (signal) => {
  logger.info(`${signal} received — shutting down gracefully`);
  if (!server) return process.exit(0);
  server.close(async () => {
    try {
      await mongoose.connection.close(false);
    } catch (err) {
      logger.warn({ err }, "Error closing MongoDB connection during shutdown");
    } finally {
      logger.info("Shutdown complete");
      process.exit(0);
    }
  });
  // Force-exit if graceful shutdown hangs (e.g. a stuck connection).
  setTimeout(() => {
    logger.warn("Forcing shutdown after timeout");
    process.exit(1);
  }, 10_000).unref();
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

if (require.main === module) {
  start();
}

module.exports = app;
