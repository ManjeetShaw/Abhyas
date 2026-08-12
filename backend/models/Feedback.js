const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    category: {
      type: String,
      enum: ["bug", "feature_request", "general", "interview_quality"],
      default: "general",
    },
    message: { type: String, required: true, maxlength: 3000 },
    rating: { type: Number, min: 1, max: 5 },
    status: {
      type: String,
      enum: ["open", "in_review", "resolved", "wont_fix"],
      default: "open",
    },
    adminNote: { type: String, default: "" },
  },
  { timestamps: true }
);

feedbackSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("Feedback", feedbackSchema);
