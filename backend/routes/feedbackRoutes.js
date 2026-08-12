const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { submitFeedback, myFeedback } = require("../controllers/feedbackController");
const { runValidation, feedbackRules } = require("../middleware/validators");

const router = express.Router();

router.post("/", protect, feedbackRules, runValidation, submitFeedback);
router.get("/mine", protect, myFeedback);

module.exports = router;
