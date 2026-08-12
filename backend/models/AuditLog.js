const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    actorEmail: { type: String }, // denormalized so logs stay readable even if the user is later deleted
    action: { type: String, required: true }, // e.g. "user.suspend", "featureFlag.update"
    targetType: { type: String }, // e.g. "User", "FeatureFlag"
    targetId: { type: String },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    ip: { type: String },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ actor: 1, createdAt: -1 });

module.exports = mongoose.model("AuditLog", auditLogSchema);
