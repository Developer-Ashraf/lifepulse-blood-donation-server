const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const config = require("../config/env");
const { getCollections } = require("../config/db");

/**
 * Verifies either a signed JWT token OR an active Better-Auth session token
 * passed via `Authorization: Bearer <token>`.
 * Always attaches the latest user document (with live role & status) to `req.user`.
 */
async function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized access: No token provided",
      });
    }

    const { usersCollection, sessionsCollection } = await getCollections();
    let user = null;

    // 1. Try verifying as signed JWT first
    try {
      const decoded = jwt.verify(token, config.jwtSecret);
      if (decoded?.email) {
        user = await usersCollection.findOne({
          email: decoded.email.toLowerCase(),
        });
      } else if (decoded?.userId && ObjectId.isValid(decoded.userId)) {
        user = await usersCollection.findOne({
          _id: new ObjectId(decoded.userId),
        });
      }
    } catch {
      // Fallback: check if token is a Better-Auth session token
      const sessionDoc = await sessionsCollection.findOne({ token });
      if (sessionDoc) {
        const isExpired =
          sessionDoc.expiresAt && new Date(sessionDoc.expiresAt) < new Date();
        if (!isExpired) {
          const userIdQuery = ObjectId.isValid(sessionDoc.userId)
            ? {
                $or: [
                  { _id: new ObjectId(sessionDoc.userId) },
                  { _id: sessionDoc.userId },
                ],
              }
            : { _id: sessionDoc.userId };
          user = await usersCollection.findOne(userIdQuery);
        }
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized access: Invalid or expired token",
      });
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      image: user.image || "",
      bloodGroup: user.bloodGroup || "",
      district: user.district || "",
      upazila: user.upazila || "",
      role: user.role || "donor",
      status: user.status || "active",
    };

    next();
  } catch (error) {
    console.error("verifyToken error:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error during authentication",
    });
  }
}

function verifyAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Forbidden access: Admin privileges required",
    });
  }
  next();
}

function verifyAdminOrVolunteer(req, res, next) {
  if (
    !req.user ||
    (req.user.role !== "admin" && req.user.role !== "volunteer")
  ) {
    return res.status(403).json({
      success: false,
      message: "Forbidden access: Admin or Volunteer privileges required",
    });
  }
  next();
}

function verifyActiveUser(req, res, next) {
  if (!req.user || req.user.status === "blocked") {
    return res.status(403).json({
      success: false,
      message:
        "Your account is currently blocked. Blocked users cannot perform this action.",
    });
  }
  next();
}

module.exports = {
  verifyToken,
  verifyAdmin,
  verifyAdminOrVolunteer,
  verifyActiveUser,
};
