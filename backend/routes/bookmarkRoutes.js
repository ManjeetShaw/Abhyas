const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const { addBookmark, listBookmarks, updateBookmark, deleteBookmark } = require("../controllers/bookmarkController");
const { runValidation, addBookmarkRules } = require("../middleware/validators");

const router = express.Router();

router.post("/", protect, addBookmarkRules, runValidation, addBookmark);
router.get("/", protect, listBookmarks);
router.patch("/:id", protect, updateBookmark);
router.delete("/:id", protect, deleteBookmark);

module.exports = router;
