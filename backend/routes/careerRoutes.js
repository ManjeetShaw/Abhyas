const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { aiOperationLimiter } = require("../middleware/rateLimiter");
const {
  getWeakTopics,
  getReadinessScore,
  flashcards,
  studyPlan,
  dailyChallenge,
} = require("../controllers/careerController");

const router = express.Router();

router.get("/weak-topics", protect, getWeakTopics);
router.get("/readiness-score", protect, getReadinessScore);
router.get("/daily-challenge", protect, dailyChallenge);
router.post("/flashcards", protect, aiOperationLimiter, flashcards);
router.post("/study-plan", protect, aiOperationLimiter, studyPlan);

module.exports = router;
