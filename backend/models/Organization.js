const mongoose = require("mongoose");
const crypto = require("crypto");

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Short random code members use to join the org (e.g. during signup or
    // from account settings) — avoids needing email-invite infrastructure.
    joinCode: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomBytes(4).toString("hex"),
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Organization", organizationSchema);
