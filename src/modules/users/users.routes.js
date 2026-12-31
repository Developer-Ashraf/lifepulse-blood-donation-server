const express = require("express");
const {
  verifyToken,
  verifyAdmin,
} = require("../../middlewares/auth.middleware");
const {
  getMyProfile,
  updateMyProfile,
  searchDonors,
  getAllUsers,
  updateUserStatus,
  updateUserRole,
} = require("./users.controller");

const router = express.Router();

// Public
router.get("/search-donors", searchDonors);

// Private (Logged-in user)
router.get("/me", verifyToken, getMyProfile);
router.patch("/me", verifyToken, updateMyProfile);

// Admin only
router.get("/", verifyToken, verifyAdmin, getAllUsers);
router.patch("/:id/status", verifyToken, verifyAdmin, updateUserStatus);
router.patch("/:id/role", verifyToken, verifyAdmin, updateUserRole);

module.exports = router;
