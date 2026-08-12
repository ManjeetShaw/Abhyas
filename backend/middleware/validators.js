const { body, validationResult } = require("express-validator");

/**
 * Rejects the request early (before it reaches the controller / touches the
 * DB) if validation failed, using the FIRST failing rule's message so the
 * response is identical to what the controller itself would have returned
 * for the same bad input. This is purely a fast-fail layer — it doesn't
 * change what's accepted or rejected, only how early rejection happens.
 */
const runValidation = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const first = result.array({ onlyFirstError: true })[0];
  return res.status(400).json({ message: first.msg });
};

// ---- Auth --------------------------------------------------------------

const signupRules = [
  body("name").exists({ checkFalsy: true }).withMessage("Name, email and password are required"),
  body("email").exists({ checkFalsy: true }).withMessage("Name, email and password are required"),
  body("password").exists({ checkFalsy: true }).withMessage("Name, email and password are required"),
  body("email").if(body("email").exists({ checkFalsy: true })).isEmail().withMessage("Please provide a valid email"),
];

const loginRules = [
  body("email").exists({ checkFalsy: true }).withMessage("Email and password are required"),
  body("password").exists({ checkFalsy: true }).withMessage("Email and password are required"),
];

const changePasswordRules = [
  body("currentPassword").exists({ checkFalsy: true }).withMessage("Current and new password are required"),
  body("newPassword").exists({ checkFalsy: true }).withMessage("Current and new password are required"),
  body("newPassword")
    .if(body("newPassword").exists({ checkFalsy: true }))
    .isLength({ min: 6 })
    .withMessage("New password must be at least 6 characters"),
];

const updateProfileRules = [
  body("name")
    .optional()
    .custom((value) => {
      if (typeof value === "string" && !value.trim()) throw new Error("Name cannot be empty");
      return true;
    }),
];

// ---- Interview -----------------------------------------------------------

const startInterviewRules = [
  body("role").exists({ checkFalsy: true }).withMessage("Role and interview type are required"),
  body("type").exists({ checkFalsy: true }).withMessage("Role and interview type are required"),
];

const submitAnswerRules = [
  body("answer").exists({ checkFalsy: true }).withMessage("Answer text is required"),
];

// ---- Resume ----------------------------------------------------------------

const atsScoreRules = [
  body("jobDescription").exists({ checkFalsy: true }).withMessage("Job description is required"),
];

// ---- Bookmarks -------------------------------------------------------------

const addBookmarkRules = [
  body("interviewId").exists({ checkFalsy: true }).withMessage("interviewId and questionId are required"),
  body("questionId").exists({ checkFalsy: true }).withMessage("interviewId and questionId are required"),
];

// ---- Feedback ----------------------------------------------------------

const feedbackRules = [
  body("message").exists({ checkFalsy: true }).withMessage("Feedback message is required"),
  body("rating")
    .optional({ checkFalsy: true })
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be between 1 and 5"),
];

module.exports = {
  runValidation,
  signupRules,
  loginRules,
  changePasswordRules,
  updateProfileRules,
  startInterviewRules,
  submitAnswerRules,
  atsScoreRules,
  addBookmarkRules,
  feedbackRules,
};
