const express = require("express");
const {
  verifyToken,
  verifyAdminOrVolunteer,
} = require("../../middlewares/auth.middleware");
const { getDashboardStats, getPublicStats } = require("./stats.controller");

const router = express.Router();

router.get("/public", getPublicStats);
router.get("/dashboard", verifyToken, verifyAdminOrVolunteer, getDashboardStats);

module.exports = router;
