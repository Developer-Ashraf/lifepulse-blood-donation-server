const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const config = require("../../config/env");
const { getCollections } = require("../../config/db");

/**
 * Exchanges a valid Better-Auth session token for a signed JWT token
 * used to authorize all private Express API requests.
 */
async function issueJwtToken(req, res) {
  try {
    const { sessionToken, email } = req.body || {};
    const { usersCollection, sessionsCollection } = await getCollections();

    let user = null;

    if (sessionToken) {
      const sessionDoc = await sessionsCollection.findOne({
        token: sessionToken,
      });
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
    } else if (email) {
      // Secondary fallback: verify user exists and has at least one active session
      const foundUser = await usersCollection.findOne({
        email: email.toLowerCase(),
      });
      if (foundUser) {
        const activeSession = await sessionsCollection.findOne({
          $or: [{ userId: foundUser._id }, { userId: foundUser._id.toString() }],
          expiresAt: { $gt: new Date() },
        });
        if (activeSession) {
          user = foundUser;
        }
      }
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "No active session found to issue JWT token",
      });
    }

    const payload = {
      userId: user._id.toString(),
      email: user.email,
      role: user.role || "donor",
      status: user.status || "active",
    };

    const token = jwt.sign(payload, config.jwtSecret, { expiresIn: "7d" });

    return res.status(200).json({
      success: true,
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        image: user.image || "",
        bloodGroup: user.bloodGroup || "",
        district: user.district || "",
        upazila: user.upazila || "",
        role: user.role || "donor",
        status: user.status || "active",
      },
    });
  } catch (error) {
    console.error("issueJwtToken error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to issue JWT token",
    });
  }
}

module.exports = { issueJwtToken };
