const crypto = require("crypto");
const FeatureFlag = require("../models/FeatureFlag");
const { cached } = require("../utils/cache");

/**
 * Deterministic percentage rollout: hash(userId + flagKey) into a stable
 * 0-99 bucket so the same user always gets the same on/off result for a
 * given flag (no flapping between requests), without storing per-user
 * assignments anywhere.
 */
function inRollout(userId, key, percent) {
  if (percent >= 100) return true;
  if (percent <= 0) return false;
  const hash = crypto.createHash("md5").update(`${userId}:${key}`).digest("hex");
  const bucket = parseInt(hash.slice(0, 8), 16) % 100;
  return bucket < percent;
}

// @route GET /api/feature-flags
// Returns a simple { [key]: boolean } map for every flag, resolved for the
// requesting user (rollout percentage applied). Never exposes description,
// rolloutPercent itself, or who last changed it — that's admin-only data.
const getPublicFlags = async (req, res) => {
  try {
    const flags = await cached("feature-flags:all", 30, () => FeatureFlag.find({}).lean());
    const resolved = {};
    flags.forEach((f) => {
      resolved[f.key] = f.enabled && inRollout(req.user.id, f.key, f.rolloutPercent ?? 100);
    });
    res.status(200).json({ flags: resolved });
  } catch (err) {
    // Fail open with an empty flag set rather than blocking the app —
    // feature flags should never be a single point of failure.
    res.status(200).json({ flags: {} });
  }
};

module.exports = { getPublicFlags };
