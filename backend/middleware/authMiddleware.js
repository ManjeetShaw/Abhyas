const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
  try {
    const token =
      req.cookies?.token ||
      (req.headers.authorization?.startsWith("Bearer")
        ? req.headers.authorization.split(" ")[1]
        : null);

    if (!token) {
      return res.status(401).json({ message: "Not authorized, no token" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({ message: "Not authorized, user not found" });
    }

    if (user.status === "suspended") {
      return res.status(403).json({ message: "This account has been suspended" });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: "Not authorized, token invalid" });
  }
};

/**
 * Role-based access control — use after `protect` (which sets req.user).
 * requireRole("admin") only allows platform admins; requireRole("org_admin")
 * allows both org_admins and admins (admins can do anything an org_admin
 * can, but not vice versa).
 */
const ROLE_RANK = { user: 0, org_admin: 1, admin: 2 };

const requireRole = (minRole) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ message: "Not authorized, no token" });
  const userRank = ROLE_RANK[req.user.role] ?? 0;
  const requiredRank = ROLE_RANK[minRole] ?? 0;
  if (userRank < requiredRank) {
    return res.status(403).json({ message: "You do not have permission to perform this action" });
  }
  next();
};

module.exports = { protect, requireRole };
