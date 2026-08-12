const PDFDocument = require("pdfkit");
const User = require("../models/User");
const Interview = require("../models/Interview");
const Feedback = require("../models/Feedback");
const FeatureFlag = require("../models/FeatureFlag");
const AuditLog = require("../models/AuditLog");
const Organization = require("../models/Organization");
const { recordAudit } = require("../utils/audit");

// ---------------------------------------------------------------------
// User management
// ---------------------------------------------------------------------

// @route GET /api/admin/users?search=&page=&limit=&role=&status=
const listUsers = async (req, res) => {
  try {
    const { search, role, status } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));

    const query = {};
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ];
    }
    if (role) query.role = role;
    if (status) query.status = status;

    const [users, total] = await Promise.all([
      User.find(query)
        .select("name email role status gamification createdAt organization")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      User.countDocuments(query),
    ]);

    res.status(200).json({ users, pagination: { page, limit, total, hasMore: page * limit < total } });
  } catch (err) {
    res.status(500).json({ message: "Could not fetch users", error: err.message });
  }
};

// @route PATCH /api/admin/users/:id
// body: { role?, status? }
const updateUser = async (req, res) => {
  try {
    const { role, status } = req.body;
    const updates = {};
    if (role) {
      if (!["user", "org_admin", "admin"].includes(role)) {
        return res.status(400).json({ message: "Invalid role" });
      }
      updates.role = role;
    }
    if (status) {
      if (!["active", "suspended"].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }
      updates.status = status;
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select(
      "name email role status"
    );
    if (!user) return res.status(404).json({ message: "User not found" });

    await recordAudit({
      actor: req.user,
      action: status ? `user.${status}` : "user.role_change",
      targetType: "User",
      targetId: user._id,
      metadata: updates,
      ip: req.ip,
    });

    res.status(200).json({ user });
  } catch (err) {
    res.status(500).json({ message: "Could not update user", error: err.message });
  }
};

// ---------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------

// @route GET /api/admin/analytics/usage
const usageAnalytics = async (req, res) => {
  try {
    const [totalUsers, activeLast7d, activeLast30d, newLast30d, suspended] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ "gamification.lastActiveDate": { $gte: daysAgo(7) } }),
      User.countDocuments({ "gamification.lastActiveDate": { $gte: daysAgo(30) } }),
      User.countDocuments({ createdAt: { $gte: daysAgo(30) } }),
      User.countDocuments({ status: "suspended" }),
    ]);

    res.status(200).json({ totalUsers, activeLast7d, activeLast30d, newLast30d, suspended });
  } catch (err) {
    res.status(500).json({ message: "Could not compute usage analytics", error: err.message });
  }
};

// @route GET /api/admin/analytics/interviews
const interviewAnalytics = async (req, res) => {
  try {
    const [totalInterviews, completedInterviews, byType, avgScoreAgg, last30dCount] = await Promise.all([
      Interview.countDocuments({}),
      Interview.countDocuments({ status: "completed" }),
      Interview.aggregate([{ $group: { _id: "$type", count: { $sum: 1 } } }]),
      Interview.aggregate([
        { $match: { score: { $ne: null } } },
        { $group: { _id: null, avg: { $avg: "$score" } } },
      ]),
      Interview.countDocuments({ createdAt: { $gte: daysAgo(30) } }),
    ]);

    res.status(200).json({
      totalInterviews,
      completedInterviews,
      last30dCount,
      averageScore: avgScoreAgg[0] ? Math.round(avgScoreAgg[0].avg) : null,
      byType: byType.map((t) => ({ type: t._id, count: t.count })),
    });
  } catch (err) {
    res.status(500).json({ message: "Could not compute interview analytics", error: err.message });
  }
};

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

// ---------------------------------------------------------------------
// Feedback management
// ---------------------------------------------------------------------

// @route GET /api/admin/feedback?status=
const listFeedback = async (req, res) => {
  try {
    const query = {};
    if (req.query.status) query.status = req.query.status;
    const feedback = await Feedback.find(query).populate("userId", "name email").sort({ createdAt: -1 }).lean();
    res.status(200).json({ feedback });
  } catch (err) {
    res.status(500).json({ message: "Could not fetch feedback", error: err.message });
  }
};

// @route PATCH /api/admin/feedback/:id
// body: { status?, adminNote? }
const updateFeedback = async (req, res) => {
  try {
    const { status, adminNote } = req.body;
    const updates = {};
    if (status) updates.status = status;
    if (adminNote !== undefined) updates.adminNote = adminNote;

    const feedback = await Feedback.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!feedback) return res.status(404).json({ message: "Feedback not found" });

    await recordAudit({
      actor: req.user,
      action: "feedback.update",
      targetType: "Feedback",
      targetId: feedback._id,
      metadata: updates,
      ip: req.ip,
    });

    res.status(200).json({ feedback });
  } catch (err) {
    res.status(500).json({ message: "Could not update feedback", error: err.message });
  }
};

// ---------------------------------------------------------------------
// Feature flags
// ---------------------------------------------------------------------

// @route GET /api/admin/feature-flags
const listFeatureFlags = async (req, res) => {
  try {
    const flags = await FeatureFlag.find({}).sort({ key: 1 }).lean();
    res.status(200).json({ flags });
  } catch (err) {
    res.status(500).json({ message: "Could not fetch feature flags", error: err.message });
  }
};

// @route PUT /api/admin/feature-flags/:key
// body: { enabled, rolloutPercent?, description? }
const upsertFeatureFlag = async (req, res) => {
  try {
    const { enabled, rolloutPercent, description } = req.body;
    const flag = await FeatureFlag.findOneAndUpdate(
      { key: req.params.key },
      {
        key: req.params.key,
        enabled: !!enabled,
        ...(rolloutPercent !== undefined ? { rolloutPercent } : {}),
        ...(description !== undefined ? { description } : {}),
        updatedBy: req.user._id,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await recordAudit({
      actor: req.user,
      action: "featureFlag.update",
      targetType: "FeatureFlag",
      targetId: flag.key,
      metadata: { enabled: flag.enabled, rolloutPercent: flag.rolloutPercent },
      ip: req.ip,
    });

    res.status(200).json({ flag });
  } catch (err) {
    res.status(500).json({ message: "Could not update feature flag", error: err.message });
  }
};

// ---------------------------------------------------------------------
// Audit logs
// ---------------------------------------------------------------------

// @route GET /api/admin/audit-logs?page=&limit=
const listAuditLogs = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 50));

    const [logs, total] = await Promise.all([
      AuditLog.find({}).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      AuditLog.countDocuments({}),
    ]);

    res.status(200).json({ logs, pagination: { page, limit, total, hasMore: page * limit < total } });
  } catch (err) {
    res.status(500).json({ message: "Could not fetch audit logs", error: err.message });
  }
};

// ---------------------------------------------------------------------
// Export reports (CSV / PDF)
// ---------------------------------------------------------------------

function toCsv(rows, columns) {
  const escape = (val) => {
    const s = val === null || val === undefined ? "" : String(val);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => escape(c.label)).join(",");
  const body = rows.map((row) => columns.map((c) => escape(row[c.key])).join(",")).join("\n");
  return `${header}\n${body}`;
}

// @route GET /api/admin/export/users.csv
const exportUsersCsv = async (req, res) => {
  try {
    const users = await User.find({}).select("name email role status createdAt gamification").lean();
    const rows = users.map((u) => ({
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      xp: u.gamification?.xp ?? 0,
      streak: u.gamification?.streak ?? 0,
      joinedAt: u.createdAt?.toISOString(),
    }));
    const csv = toCsv(rows, [
      { key: "name", label: "Name" },
      { key: "email", label: "Email" },
      { key: "role", label: "Role" },
      { key: "status", label: "Status" },
      { key: "xp", label: "XP" },
      { key: "streak", label: "Streak" },
      { key: "joinedAt", label: "Joined At" },
    ]);

    await recordAudit({ actor: req.user, action: "export.users_csv", ip: req.ip });

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="users.csv"');
    res.status(200).send(csv);
  } catch (err) {
    res.status(500).json({ message: "Could not export users", error: err.message });
  }
};

// @route GET /api/admin/export/platform-report.pdf
// A short PDF summary report combining usage + interview analytics —
// suitable for sharing with stakeholders.
const exportPlatformReportPdf = async (req, res) => {
  try {
    const [totalUsers, activeLast30d, totalInterviews, completedInterviews, avgScoreAgg] = await Promise.all([
      User.countDocuments({}),
      User.countDocuments({ "gamification.lastActiveDate": { $gte: daysAgo(30) } }),
      Interview.countDocuments({}),
      Interview.countDocuments({ status: "completed" }),
      Interview.aggregate([{ $match: { score: { $ne: null } } }, { $group: { _id: null, avg: { $avg: "$score" } } }]),
    ]);

    await recordAudit({ actor: req.user, action: "export.platform_report_pdf", ip: req.ip });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", 'attachment; filename="platform-report.pdf"');

    const doc = new PDFDocument({ margin: 50 });
    doc.pipe(res);

    doc.fontSize(20).text("Abhyas — Platform Report", { align: "center" });
    doc.fontSize(10).fillColor("gray").text(new Date().toLocaleString(), { align: "center" });
    doc.moveDown(2);

    doc.fillColor("black").fontSize(14).text("Usage");
    doc.fontSize(11).text(`Total users: ${totalUsers}`);
    doc.text(`Active in last 30 days: ${activeLast30d}`);
    doc.moveDown();

    doc.fontSize(14).text("Interviews");
    doc.fontSize(11).text(`Total interviews: ${totalInterviews}`);
    doc.text(`Completed: ${completedInterviews}`);
    doc.text(`Average score: ${avgScoreAgg[0] ? Math.round(avgScoreAgg[0].avg) : "N/A"}`);

    doc.end();
  } catch (err) {
    if (!res.headersSent) {
      res.status(500).json({ message: "Could not export platform report", error: err.message });
    } else {
      res.end();
    }
  }
};

// ---------------------------------------------------------------------
// Organizations (colleges / training institutes)
// ---------------------------------------------------------------------

// @route POST /api/admin/organizations
// body: { name }
const createOrganization = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) return res.status(400).json({ message: "Organization name is required" });

    const org = await Organization.create({ name, createdBy: req.user._id });
    await User.findByIdAndUpdate(req.user._id, { organization: org._id, role: "org_admin" });

    await recordAudit({
      actor: req.user,
      action: "organization.create",
      targetType: "Organization",
      targetId: org._id,
      ip: req.ip,
    });

    res.status(201).json({ organization: org });
  } catch (err) {
    res.status(500).json({ message: "Could not create organization", error: err.message });
  }
};

// @route GET /api/organizations/dashboard
// For org_admins/admins: aggregate stats across every member of their org.
const organizationDashboard = async (req, res) => {
  try {
    if (!req.user.organization) {
      return res.status(400).json({ message: "You are not part of an organization" });
    }

    const members = await User.find({ organization: req.user.organization })
      .select("name email gamification createdAt")
      .lean();
    const memberIds = members.map((m) => m._id);

    const interviews = await Interview.find({ userId: { $in: memberIds } })
      .select("userId score status createdAt")
      .lean();

    const completed = interviews.filter((i) => i.status === "completed" && i.score != null);
    const averageScore = completed.length
      ? Math.round(completed.reduce((s, i) => s + i.score, 0) / completed.length)
      : null;

    const memberStats = members.map((m) => {
      const mine = interviews.filter((i) => String(i.userId) === String(m._id));
      const mineCompleted = mine.filter((i) => i.status === "completed" && i.score != null);
      return {
        userId: m._id,
        name: m.name,
        email: m.email,
        totalInterviews: mine.length,
        averageScore: mineCompleted.length
          ? Math.round(mineCompleted.reduce((s, i) => s + i.score, 0) / mineCompleted.length)
          : null,
        streak: m.gamification?.streak || 0,
      };
    });

    res.status(200).json({
      memberCount: members.length,
      totalInterviews: interviews.length,
      averageScore,
      members: memberStats,
    });
  } catch (err) {
    res.status(500).json({ message: "Could not load organization dashboard", error: err.message });
  }
};

// @route POST /api/organizations/join
// body: { joinCode }
const joinOrganization = async (req, res) => {
  try {
    const { joinCode } = req.body;
    if (!joinCode) return res.status(400).json({ message: "Join code is required" });

    const org = await Organization.findOne({ joinCode: joinCode.trim() });
    if (!org) return res.status(404).json({ message: "Invalid join code" });

    await User.findByIdAndUpdate(req.user._id, { organization: org._id });
    res.status(200).json({ organization: { id: org._id, name: org.name } });
  } catch (err) {
    res.status(500).json({ message: "Could not join organization", error: err.message });
  }
};

module.exports = {
  listUsers,
  updateUser,
  usageAnalytics,
  interviewAnalytics,
  listFeedback,
  updateFeedback,
  listFeatureFlags,
  upsertFeatureFlag,
  listAuditLogs,
  exportUsersCsv,
  exportPlatformReportPdf,
  createOrganization,
  organizationDashboard,
  joinOrganization,
};
