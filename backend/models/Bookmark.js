const mongoose = require("mongoose");

const bookmarkSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    interview: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Interview",
      required: true,
    },
    questionId: {
      // The sub-document _id of the question inside Interview.questions
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    questionText: {
      type: String,
      required: true,
    },
    role: { type: String, default: "" },
    type: { type: String, default: "" },
    note: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    favorite: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// A user can only bookmark a given question once — re-bookmarking updates
// the existing entry instead of creating duplicates.
bookmarkSchema.index({ userId: 1, questionId: 1 }, { unique: true });
// Powers "list my bookmarks, most recent first".
bookmarkSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model("Bookmark", bookmarkSchema);
