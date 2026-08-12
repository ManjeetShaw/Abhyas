const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");
const { aiOperationLimiter } = require("../middleware/rateLimiter");
const { uploadResume, getResume, deleteResume, getAtsScore } = require("../controllers/resumeController");
const { optimizeResumeHandler } = require("../controllers/careerController");
const { runValidation, atsScoreRules } = require("../middleware/validators");

const router = express.Router();

router.post("/upload", protect, upload.single("resume"), uploadResume);
router.post("/ats-score", protect, aiOperationLimiter, atsScoreRules, runValidation, getAtsScore);
router.post("/optimize", protect, aiOperationLimiter, optimizeResumeHandler);
router.get("/", protect, getResume);
router.delete("/", protect, deleteResume);

module.exports = router;
