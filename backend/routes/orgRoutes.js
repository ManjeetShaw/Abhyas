const express = require("express");
const { protect, requireRole } = require("../middleware/authMiddleware");
const { createOrganization, organizationDashboard, joinOrganization } = require("../controllers/adminController");

const router = express.Router();

router.post("/", protect, createOrganization);
router.post("/join", protect, joinOrganization);
router.get("/dashboard", protect, requireRole("org_admin"), organizationDashboard);

module.exports = router;
