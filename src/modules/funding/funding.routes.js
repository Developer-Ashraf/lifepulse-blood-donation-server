const express = require("express");
const { verifyToken } = require("../../middlewares/auth.middleware");
const {
  getAllFundings,
  createCheckoutSession,
  verifyStripeFunding,
  handleSslSuccess,
  handleSslFail,
  handleSslCancel,
} = require("./funding.controller");

const router = express.Router();

router.get("/", verifyToken, getAllFundings);
router.post("/create-checkout-session", verifyToken, createCheckoutSession);
router.post("/verify-stripe", verifyToken, verifyStripeFunding);

// SSLCommerz redirect callbacks (POST from gateway)
router.post("/ssl-success/:tranId", handleSslSuccess);
router.post("/ssl-fail/:tranId", handleSslFail);
router.post("/ssl-cancel/:tranId", handleSslCancel);

module.exports = router;
