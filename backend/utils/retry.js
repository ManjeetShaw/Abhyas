const logger = require("./logger");

/**
 * Retries an async function with exponential backoff + jitter. Intended for
 * transient failures (network blips, upstream 429/5xx) — not for validation
 * or auth errors, which should fail immediately.
 *
 * @param {() => Promise<any>} fn
 * @param {{retries?: number, baseDelayMs?: number, isRetryable?: (err) => boolean, label?: string}} opts
 */
async function retry(fn, opts = {}) {
  const { retries = 2, baseDelayMs = 400, isRetryable = defaultIsRetryable, label = "operation" } = opts;

  let attempt = 0;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt += 1;
      const canRetry = attempt <= retries && isRetryable(err);
      if (!canRetry) throw err;

      const delay = baseDelayMs * 2 ** (attempt - 1) + Math.floor(Math.random() * 100);
      logger.warn(
        { err: err.message, attempt, retries, delayMs: delay },
        `${label} failed, retrying (${attempt}/${retries})`
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/**
 * By default, retry network-level failures and 429/5xx-style errors (as
 * signaled by the error message, since fetch() doesn't give us a status
 * code object) — but not 4xx client errors like bad prompts/auth failures,
 * which won't succeed on retry.
 */
function defaultIsRetryable(err) {
  const msg = String(err?.message || "");
  if (/ECONNRESET|ETIMEDOUT|ENOTFOUND|ECONNREFUSED|fetch failed|network/i.test(msg)) return true;
  const statusMatch = msg.match(/\((\d{3})\)/);
  if (statusMatch) {
    const status = Number(statusMatch[1]);
    return status === 429 || status >= 500;
  }
  return false;
}

module.exports = { retry, defaultIsRetryable };
