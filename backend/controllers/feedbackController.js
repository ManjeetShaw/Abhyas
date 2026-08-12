const Feedback = require("../models/Feedback");

// @route POST /api/feedback
// body: { category?, message, rating? }
const submitFeedback = async (req, res) => {
  try {
    const { category, message, rating } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ message: "Feedback message is required" });
    }

    const feedback = await Feedback.create({
      userId: req.user.id,
      category: category || "general",
      message: message.trim(),
      rating,
    });

    res.status(201).json({ feedback });
  } catch (err) {
    res.status(500).json({ message: "Could not submit feedback", error: err.message });
  }
};

// @route GET /api/feedback/mine
const myFeedback = async (req, res) => {
  try {
    const feedback = await Feedback.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    res.status(200).json({ feedback });
  } catch (err) {
    res.status(500).json({ message: "Could not fetch your feedback", error: err.message });
  }
};

module.exports = { submitFeedback, myFeedback };
