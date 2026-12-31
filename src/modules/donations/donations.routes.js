const express = require("express");
const {
  verifyToken,
  verifyAdminOrVolunteer,
  verifyActiveUser,
} = require("../../middlewares/auth.middleware");
const {
  getPendingRequests,
  getMyDonationRequests,
  getAllDonationRequests,
  getDonationRequestById,
  createDonationRequest,
  updateDonationRequest,
  confirmDonation,
  updateDonationStatus,
  deleteDonationRequest,
} = require("./donations.controller");

const router = express.Router();

// Public
router.get("/pending", getPendingRequests);

// Private
router.get("/my", verifyToken, getMyDonationRequests);
router.get("/all", verifyToken, verifyAdminOrVolunteer, getAllDonationRequests);
router.get("/:id", verifyToken, getDonationRequestById);

router.post("/", verifyToken, verifyActiveUser, createDonationRequest);
router.patch("/:id", verifyToken, updateDonationRequest);
router.patch("/:id/donate", verifyToken, verifyActiveUser, confirmDonation);
router.patch("/:id/status", verifyToken, updateDonationStatus);
router.delete("/:id", verifyToken, deleteDonationRequest);

module.exports = router;
