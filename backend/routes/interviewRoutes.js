const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const {
  startInterview,
  submitAnswer,
  listInterviews,
  getInterview,
  getStats,
  getTranscript,
  updateNotes,
} = require("../controllers/interviewController");
const { getScorecard } = require("../controllers/careerController");
const { runValidation, startInterviewRules, submitAnswerRules } = require("../middleware/validators");

const router = express.Router();

router.post("/start", protect, startInterviewRules, runValidation, startInterview);
router.post("/:id/answer", protect, submitAnswerRules, runValidation, submitAnswer);
router.get("/stats/summary", protect, getStats);
router.get("/", protect, listInterviews);
router.get("/:id", protect, getInterview);
router.get("/:id/transcript", protect, getTranscript);
router.get("/:id/scorecard", protect, getScorecard);
router.patch("/:id/notes", protect, updateNotes);

module.exports = router;
