const mongoose = require("mongoose");

const resumeSchema = new mongoose.Schema(
  {
    userId: {
  type: mongoose.Schema.Types.ObjectId,
  ref: "User",
  required: true,
},
isPrimary: {
  type: Boolean,
  default: false,
},
    fileName: {
      type: String,
      required: true,
    },
    filePath: {
      type: String,
      required: true,
    },
    extractedText: {
      type: String,
      default: "",
    },
    skills: {
      type: [String],
      default: [],
    },
    projects: {
      type: [String],
      default: [],
    },
    lastAtsCheck: {
      atsScore: { type: Number, default: null },
      missingKeywords: { type: [String], default: [] },
      suggestions: { type: [String], default: [] },
      jobDescription: { type: String, default: "" },
      checkedAt: { type: Date, default: null },
    },
    experience: {
      type: [String],
      default: [],
    },
    education: {
      type: [String],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Resume", resumeSchema);
