const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 6,
      select: false,
    },
    avatar: {
      type: String,
      default: "",
    },
    targetRole: {
      type: String,
      default: "",
    },
    resetPasswordToken: String,
    resetPasswordExpires: Date,

    // --- Enterprise: RBAC, organization membership, account status ------
    // Additive fields — existing user docs default to "user"/active/no-org,
    // i.e. today's behavior for every current account.
    role: {
      type: String,
      enum: ["user", "org_admin", "admin"],
      default: "user",
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Organization",
      default: null,
    },
    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active",
    },
    // Opt-in public candidate profile (e.g. abhyas.app/p/:slug) — off by
    // default, never exposes data unless the user explicitly enables it.
    publicProfile: {
      enabled: { type: Boolean, default: false },
      slug: { type: String, default: null, unique: true, sparse: true },
    },

    // --- Gamification (additive — existing documents default cleanly) ---
    gamification: {
      xp: { type: Number, default: 0 },
      streak: { type: Number, default: 0 },
      longestStreak: { type: Number, default: 0 },
      totalCompleted: { type: Number, default: 0 },
      badges: { type: [String], default: [] },
      lastActiveDate: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model("User", userSchema);
