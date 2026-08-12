const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { githubAnalysis } = require("../controllers/careerController");

const router = express.Router();

router.post("/analyze", protect, githubAnalysis);

module.exports = router;
