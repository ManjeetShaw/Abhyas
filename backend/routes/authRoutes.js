const express = require("express");
const {
  signup,
  login,
  logout,
  getMe,
  forgotPassword,
  resetPassword,
  updateProfile,
  changePassword,
} = require("../controllers/authController");
const { updatePublicProfileSettings } = require("../controllers/publicProfileController");
const { protect } = require("../middleware/authMiddleware");
const {
  runValidation,
  signupRules,
  loginRules,
  changePasswordRules,
  updateProfileRules,
} = require("../middleware/validators");

const router = express.Router();

router.post("/signup", signupRules, runValidation, signup);
router.post("/login", loginRules, runValidation, login);
router.post("/logout", logout);
router.get("/me", protect, getMe);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password/:token", resetPassword);
router.patch("/profile", protect, updateProfileRules, runValidation, updateProfile);
router.post("/change-password", protect, changePasswordRules, runValidation, changePassword);
router.patch("/public-profile", protect, updatePublicProfileSettings);

module.exports = router;
