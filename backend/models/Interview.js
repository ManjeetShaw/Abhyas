const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, default: "" },
    feedback: { type: String, default: "" },
    score: { type: Number, default: null }, // overall (1-10), avg of the four below
    clarity: { type: Number, default: null },
    technicalAccuracy: { type: Number, default: null },
    completeness: { type: Number, default: null },
    confidence: { type: Number, default: null },
    language: { type: String, default: null }, // set when answered as code (coding round)
    followUps: { type: [String], default: [] },
  },
  { _id: true, timestamps: true }
);

const interviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ["Technical", "HR", "Behavioral", "System Design"],
      required: true,
    },
    difficulty: {
      type: String,
      enum: ["Easy", "Medium", "Hard"],
      default: "Medium",
    },
    personality: {
      type: String,
      enum: ["Friendly HR", "Strict FAANG Interviewer", "Startup Founder", "Senior Engineer"],
      default: "Senior Engineer",
    },
    // Optional company-specific interview mode (e.g. "Google", "Amazon").
    // Additive — absent/"" on existing docs, falls back to generic style.
    company: {
      type: String,
      default: "",
      trim: true,
    },
    codingRound: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["created", "in-progress", "completed"],
      default: "created",
    },
    questions: {
      type: [questionSchema],
      default: [],
    },
    score: {
      type: Number,
      default: null,
    },
    summary: {
      type: String,
      default: "",
    },
    strengths: {
      type: [String],
      default: [],
    },
    weakAreas: {
      type: [String],
      default: [],
    },
    recommendedTopics: {
      type: [String],
      default: [],
    },
    // Free-text personal notes/journal entry the candidate can attach to
    // an interview after the fact. Additive — absent on existing docs
    // until first set, defaults to "".
    notes: {
      type: String,
      default: "",
      maxlength: 5000,
    },
  },
  { timestamps: true }
);

// --- Indexes -----------------------------------------------------------
// listInterviews / stats queries filter by userId and sort by recency —
// this compound index covers both the equality filter and the sort so
// Mongo can satisfy the query without an in-memory sort or full scan.
interviewSchema.index({ userId: 1, createdAt: -1 });
// Powers "in-progress interviews" / status-filtered dashboards.
interviewSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model("Interview", interviewSchema);
