const express = require("express");
const { protect, requireRole } = require("../middleware/authMiddleware");
const admin = require("../controllers/adminController");

const router = express.Router();

router.use(protect, requireRole("admin"));

router.get("/users", admin.listUsers);
router.patch("/users/:id", admin.updateUser);

router.get("/analytics/usage", admin.usageAnalytics);
router.get("/analytics/interviews", admin.interviewAnalytics);

router.get("/feedback", admin.listFeedback);
router.patch("/feedback/:id", admin.updateFeedback);

router.get("/feature-flags", admin.listFeatureFlags);
router.put("/feature-flags/:key", admin.upsertFeatureFlag);

router.get("/audit-logs", admin.listAuditLogs);

router.get("/export/users.csv", admin.exportUsersCsv);
router.get("/export/platform-report.pdf", admin.exportPlatformReportPdf);

module.exports = router;
