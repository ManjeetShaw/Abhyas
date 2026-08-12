const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { getPublicFlags } = require("../controllers/featureFlagController");

const router = express.Router();

router.get("/", protect, getPublicFlags);

module.exports = router;
