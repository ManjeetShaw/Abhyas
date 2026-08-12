const AuditLog = require("../models/AuditLog");
const logger = require("./logger");

/**
 * Records an admin/sensitive action. Best-effort: failures are logged but
 * never thrown, so a logging hiccup can't block the underlying action
 * (e.g. suspending a user should succeed even if the audit write fails).
 */
async function recordAudit({ actor, action, targetType, targetId, metadata, ip }) {
  try {
    await AuditLog.create({
      actor: actor._id || actor,
      actorEmail: actor.email,
      action,
      targetType,
      targetId: targetId ? String(targetId) : undefined,
      metadata,
      ip,
    });
  } catch (err) {
    logger.warn({ err: err.message, action }, "Failed to write audit log");
  }
}

module.exports = { recordAudit };
