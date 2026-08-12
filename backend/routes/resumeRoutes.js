// const express = require("express");
// const { protect } = require("../middleware/authMiddleware");
// const upload = require("../middleware/uploadMiddleware");
// const { aiOperationLimiter } = require("../middleware/rateLimiter");
// const { uploadResume, getResume, deleteResume, getAtsScore } = require("../controllers/resumeController");
// const { optimizeResumeHandler } = require("../controllers/careerController");
// const { runValidation, atsScoreRules } = require("../middleware/validators");

// const router = express.Router();

// router.post("/upload", protect, upload.single("resume"), uploadResume);
// router.post("/ats-score", protect, aiOperationLimiter, atsScoreRules, runValidation, getAtsScore);
// router.post("/optimize", protect, aiOperationLimiter, optimizeResumeHandler);
// router.get("/", protect, getResume);
// router.delete("/", protect, deleteResume);

// module.exports = router;





const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");
const { aiOperationLimiter } = require("../middleware/rateLimiter");

const {
  uploadResume,
  getResume,
  deleteResume,
  setPrimaryResume,
  getAtsScore,
} = require("../controllers/resumeController");

const { optimizeResumeHandler } = require("../controllers/careerController");
const { runValidation, atsScoreRules } = require("../middleware/validators");

const router = express.Router();

// Upload a new resume
router.post(
  "/upload",
  protect,
  upload.single("resume"),
  uploadResume
);

// ATS score — uses the primary resume
router.post(
  "/ats-score",
  protect,
  aiOperationLimiter,
  atsScoreRules,
  runValidation,
  getAtsScore
);

// Resume optimization
router.post(
  "/optimize",
  protect,
  aiOperationLimiter,
  optimizeResumeHandler
);

// Get all resumes
router.get(
  "/",
  protect,
  getResume
);

// Make a specific resume primary
router.patch(
  "/:id/primary",
  protect,
  setPrimaryResume
);

// Delete a specific resume
router.delete(
  "/:id",
  protect,
  deleteResume
);

module.exports = router;

