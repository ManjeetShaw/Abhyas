const logger = require("./logger");

/**
 * A minimal, provider-agnostic monitoring hook. By default it just logs
 * (already happening via pino in errorHandler) — but ops teams can wire in
 * a real APM/error-tracking provider (Sentry, Datadog, etc.) by setting
 * MONITORING_DSN and installing that provider's SDK, without changing any
 * call sites elsewhere in the app.
 *
 * Deliberately dependency-free: we don't want every deployment to be
 * forced to install/configure Sentry just to run the app. If MONITORING_DSN
 * is set but the SDK package isn't installed, we fail open (log a warning
 * once, keep running) rather than crash the app.
 */
let reporter = null;
let initAttempted = false;

function getReporter() {
  if (initAttempted) return reporter;
  initAttempted = true;

  const dsn = process.env.MONITORING_DSN;
  if (!dsn) return null;

  try {
    // Optional peer dependency — only required if MONITORING_DSN is set.
    // eslint-disable-next-line import/no-extraneous-dependencies
    const Sentry = require("@sentry/node");
    Sentry.init({ dsn, environment: process.env.NODE_ENV });
    reporter = Sentry;
    logger.info("Monitoring provider initialized");
  } catch (err) {
    logger.warn(
      { err: err.message },
      "MONITORING_DSN is set but @sentry/node isn't installed — run `npm install @sentry/node` to enable it. Continuing without external monitoring."
    );
  }
  return reporter;
}

/**
 * Reports an exception to the configured monitoring provider (if any).
 * Always safe to call — never throws, never blocks the caller.
 */
function reportError(err, context = {}) {
  const provider = getReporter();
  if (!provider) return;
  try {
    provider.captureException(err, { extra: context });
  } catch (reportErr) {
    logger.warn({ err: reportErr.message }, "Failed to report error to monitoring provider");
  }
}

/**
 * Reports a non-error event (e.g. "AI provider degraded", "cache backend
 * switched to fallback") for visibility in whatever monitoring dashboard
 * is configured.
 */
function reportEvent(message, context = {}) {
  const provider = getReporter();
  if (!provider) return;
  try {
    provider.captureMessage(message, { extra: context });
  } catch (reportErr) {
    logger.warn({ err: reportErr.message }, "Failed to report event to monitoring provider");
  }
}

module.exports = { reportError, reportEvent };
