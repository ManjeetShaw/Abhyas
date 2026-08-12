const crypto = require("crypto");
const User = require("../models/User");
const Interview = require("../models/Interview");

// @route PATCH /api/profile/public-settings
// body: { enabled }
// Enabling for the first time generates a stable random slug; the
// slug never changes afterward so any shared link keeps working.
const updatePublicProfileSettings = async (req, res) => {
  try {
    const { enabled } = req.body;
    const user = await User.findById(req.user.id);

    user.publicProfile = user.publicProfile || {};
    user.publicProfile.enabled = !!enabled;
    if (enabled && !user.publicProfile.slug) {
      user.publicProfile.slug = `${user.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30)}-${crypto
        .randomBytes(3)
        .toString("hex")}`;
    }
    await user.save();

    res.status(200).json({ publicProfile: user.publicProfile });
  } catch (err) {
    res.status(500).json({ message: "Could not update public profile settings", error: err.message });
  }
};

// @route GET /api/public/:slug  (no auth — this is the point)
// Exposes ONLY a curated, non-sensitive subset: name, target role,
// readiness-style stats, and badges. Never emails, never raw interview
// transcripts/answers, never anything the user didn't explicitly opt into.
const getPublicProfile = async (req, res) => {
  try {
    const user = await User.findOne({
      "publicProfile.slug": req.params.slug,
      "publicProfile.enabled": true,
    }).lean();

    if (!user) return res.status(404).json({ message: "Profile not found" });

    const interviews = await Interview.find({ userId: user._id, status: "completed", score: { $ne: null } })
      .select("score type createdAt")
      .lean();

    const averageScore = interviews.length
      ? Math.round(interviews.reduce((s, i) => s + i.score, 0) / interviews.length)
      : null;

    res.status(200).json({
      name: user.name,
      targetRole: user.targetRole || null,
      totalInterviews: interviews.length,
      averageScore,
      badges: user.gamification?.badges || [],
      longestStreak: user.gamification?.longestStreak || 0,
      memberSince: user.createdAt,
    });
  } catch (err) {
    res.status(500).json({ message: "Could not load profile", error: err.message });
  }
};

module.exports = { updatePublicProfileSettings, getPublicProfile };
