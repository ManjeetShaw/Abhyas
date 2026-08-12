const logger = require("./logger");

/**
 * Cache abstraction with two backends behind the same get/set/del/flush API:
 *
 *  - Redis (via ioredis), used when REDIS_URL is set and reachable.
 *  - An in-memory Map with TTL sweeping, used otherwise (local dev, or as a
 *    safe fallback if Redis is unreachable at runtime).
 *
 * The app never hard-depends on Redis being up: every method fails open
 * (returns null / no-ops) on error so a cache outage can never turn into an
 * API outage — callers always still have their normal DB-query fallback.
 */

class MemoryCache {
  constructor() {
    this.store = new Map(); // key -> { value, expiresAt }
    this.sweepInterval = setInterval(() => this._sweep(), 60_000).unref();
  }

  _sweep() {
    const now = Date.now();
    for (const [key, entry] of this.store) {
      if (entry.expiresAt && entry.expiresAt <= now) this.store.delete(key);
    }
  }

  async get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key, value, ttlSeconds) {
    const expiresAt = ttlSeconds ? Date.now() + ttlSeconds * 1000 : null;
    this.store.set(key, { value, expiresAt });
    return true;
  }

  async del(key) {
    // Supports simple prefix deletion via trailing '*' (e.g. "stats:user123:*")
    if (key.endsWith("*")) {
      const prefix = key.slice(0, -1);
      for (const existingKey of this.store.keys()) {
        if (existingKey.startsWith(prefix)) this.store.delete(existingKey);
      }
      return true;
    }
    this.store.delete(key);
    return true;
  }

  async flush() {
    this.store.clear();
    return true;
  }

  get backend() {
    return "memory";
  }
}

class RedisCache {
  constructor(client) {
    this.client = client;
  }

  async get(key) {
    try {
      const raw = await this.client.get(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      logger.warn({ err, key }, "cache get failed, treating as miss");
      return null;
    }
  }

  async set(key, value, ttlSeconds) {
    try {
      const raw = JSON.stringify(value);
      if (ttlSeconds) await this.client.set(key, raw, "EX", ttlSeconds);
      else await this.client.set(key, raw);
      return true;
    } catch (err) {
      logger.warn({ err, key }, "cache set failed");
      return false;
    }
  }

  async del(key) {
    try {
      if (key.endsWith("*")) {
        const stream = this.client.scanStream({ match: key, count: 100 });
        const pipeline = this.client.pipeline();
        let queued = 0;
        for await (const keys of stream) {
          if (keys.length) {
            keys.forEach((k) => pipeline.del(k));
            queued += keys.length;
          }
        }
        if (queued) await pipeline.exec();
      } else {
        await this.client.del(key);
      }
      return true;
    } catch (err) {
      logger.warn({ err, key }, "cache del failed");
      return false;
    }
  }

  async flush() {
    try {
      await this.client.flushdb();
      return true;
    } catch (err) {
      logger.warn({ err }, "cache flush failed");
      return false;
    }
  }

  get backend() {
    return "redis";
  }
}

let instance;

function createCache() {
  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    logger.info("REDIS_URL not set — using in-memory cache (single-instance only)");
    return new MemoryCache();
  }

  try {
    // Required lazily so environments without ioredis installed / without
    // Redis configured never pay the cost of loading it.
    const Redis = require("ioredis");
    const client = new Redis(redisUrl, {
      maxRetriesPerRequest: 2,
      retryStrategy: (times) => (times > 5 ? null : Math.min(times * 200, 2000)),
      lazyConnect: false,
    });

    client.on("error", (err) => {
      logger.warn({ err: err.message }, "Redis connection error — cache operations will fail open");
    });
    client.on("connect", () => logger.info("Redis cache connected"));

    return new RedisCache(client);
  } catch (err) {
    logger.warn({ err: err.message }, "Failed to initialize Redis client — falling back to in-memory cache");
    return new MemoryCache();
  }
}

/**
 * Singleton accessor — the whole app shares one cache instance.
 */
function getCache() {
  if (!instance) instance = createCache();
  return instance;
}

/**
 * Convenience wrapper: return the cached value for `key` if present,
 * otherwise compute it with `fn`, cache it, and return it. Cache failures
 * of any kind fall through to calling `fn` directly.
 */
async function cached(key, ttlSeconds, fn) {
  const cache = getCache();
  try {
    const hit = await cache.get(key);
    if (hit !== null && hit !== undefined) return hit;
  } catch {
    // fall through to compute fresh
  }
  const fresh = await fn();
  cache.set(key, fresh, ttlSeconds).catch(() => {});
  return fresh;
}

module.exports = { getCache, cached };
