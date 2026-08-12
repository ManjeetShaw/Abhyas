const Bookmark = require("../models/Bookmark");
const Interview = require("../models/Interview");

// @route POST /api/bookmarks
// body: { interviewId, questionId, note? }
const addBookmark = async (req, res) => {
  try {
    const { interviewId, questionId, note } = req.body;
    if (!interviewId || !questionId) {
      return res.status(400).json({ message: "interviewId and questionId are required" });
    }

    const interview = await Interview.findOne({ _id: interviewId, userId: req.user.id }).lean();
    if (!interview) return res.status(404).json({ message: "Interview not found" });

    const question = interview.questions.find((q) => String(q._id) === String(questionId));
    if (!question) return res.status(404).json({ message: "Question not found on this interview" });

    const bookmark = await Bookmark.findOneAndUpdate(
      { userId: req.user.id, questionId },
      {
        userId: req.user.id,
        interview: interview._id,
        questionId,
        questionText: question.question,
        role: interview.role,
        type: interview.type,
        note: note ?? "",
        favorite: true,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(201).json({ bookmark });
  } catch (err) {
    res.status(500).json({ message: "Could not save bookmark", error: err.message });
  }
};

// @route GET /api/bookmarks
const listBookmarks = async (req, res) => {
  try {
    const bookmarks = await Bookmark.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    res.status(200).json({ bookmarks });
  } catch (err) {
    res.status(500).json({ message: "Could not fetch bookmarks", error: err.message });
  }
};

// @route PATCH /api/bookmarks/:id
// body: { note }
const updateBookmark = async (req, res) => {
  try {
    const bookmark = await Bookmark.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { note: req.body.note ?? "" },
      { new: true }
    );
    if (!bookmark) return res.status(404).json({ message: "Bookmark not found" });
    res.status(200).json({ bookmark });
  } catch (err) {
    res.status(500).json({ message: "Could not update bookmark", error: err.message });
  }
};

// @route DELETE /api/bookmarks/:id
const deleteBookmark = async (req, res) => {
  try {
    const result = await Bookmark.deleteOne({ _id: req.params.id, userId: req.user.id });
    if (result.deletedCount === 0) return res.status(404).json({ message: "Bookmark not found" });
    res.status(200).json({ message: "Bookmark removed" });
  } catch (err) {
    res.status(500).json({ message: "Could not delete bookmark", error: err.message });
  }
};

module.exports = { addBookmark, listBookmarks, updateBookmark, deleteBookmark };
