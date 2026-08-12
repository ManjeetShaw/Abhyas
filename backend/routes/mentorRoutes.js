const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { mentorAsk } = require("../controllers/careerController");

const router = express.Router();

router.post("/ask", protect, mentorAsk);

module.exports = router;
