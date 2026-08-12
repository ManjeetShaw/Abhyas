const mongoose = require("mongoose");

const featureFlagSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: "" },
    enabled: { type: Boolean, default: false },
    // Optional gradual rollout: 0-100. If set, enabled acts as a hard
    // on/off override; rolloutPercent only applies when enabled is true
    // and gives a simple percentage-based rollout via a stable hash of
    // the requesting user's id.
    rolloutPercent: { type: Number, default: 100, min: 0, max: 100 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("FeatureFlag", featureFlagSchema);
