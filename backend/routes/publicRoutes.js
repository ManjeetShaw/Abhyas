const express = require("express");
const { getPublicProfile } = require("../controllers/publicProfileController");

const router = express.Router();

// No `protect` here — public profiles are meant to be viewable without an
// account, same as e.g. a public GitHub/LinkedIn profile page. Only users
// who explicitly enabled `publicProfile.enabled` are ever returned (see
// controller), and only a curated, non-sensitive field subset is exposed.
router.get("/:slug", getPublicProfile);

module.exports = router;
