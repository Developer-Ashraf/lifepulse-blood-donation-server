const { ObjectId } = require("mongodb");
const { getCollections } = require("../../config/db");

/**
 * GET /api/users/me - Logged-in user profile
 */
async function getMyProfile(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
}

/**
 * PATCH /api/users/me - Update own profile (email is strictly immutable)
 */
async function updateMyProfile(req, res) {
  try {
    const { name, image, bloodGroup, district, upazila } = req.body || {};
    const { usersCollection } = await getCollections();

    const updateFields = { updatedAt: new Date() };
    if (typeof name === "string" && name.trim()) updateFields.name = name.trim();
    if (typeof image === "string") updateFields.image = image.trim();
    if (typeof bloodGroup === "string" && bloodGroup.trim())
      updateFields.bloodGroup = bloodGroup.trim();
    if (typeof district === "string" && district.trim())
      updateFields.district = district.trim();
    if (typeof upazila === "string" && upazila.trim())
      updateFields.upazila = upazila.trim();

    const userIdQuery = ObjectId.isValid(req.user.id)
      ? { _id: new ObjectId(req.user.id) }
      : { email: req.user.email };

    await usersCollection.updateOne(userIdQuery, { $set: updateFields });
    const updatedUser = await usersCollection.findOne(userIdQuery);

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        id: updatedUser._id.toString(),
        name: updatedUser.name,
        email: updatedUser.email,
        image: updatedUser.image || "",
        bloodGroup: updatedUser.bloodGroup || "",
        district: updatedUser.district || "",
        upazila: updatedUser.upazila || "",
        role: updatedUser.role || "donor",
        status: updatedUser.status || "active",
      },
    });
  } catch (error) {
    console.error("updateMyProfile error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update profile",
    });
  }
}

/**
 * GET /api/users/search-donors - Public donor search by bloodGroup, district, upazila
 */
async function searchDonors(req, res) {
  try {
    const { bloodGroup, district, upazila } = req.query;
    const { usersCollection } = await getCollections();

    const query = { status: { $ne: "blocked" } };
    if (bloodGroup && bloodGroup.trim()) {
      query.bloodGroup = bloodGroup.trim();
    }
    if (district && district.trim()) {
      query.district = { $regex: new RegExp(`^${district.trim()}$`, "i") };
    }
    if (upazila && upazila.trim()) {
      query.upazila = { $regex: new RegExp(`^${upazila.trim()}$`, "i") };
    }

    const donors = await usersCollection
      .find(query)
      .project({
        name: 1,
        email: 1,
        image: 1,
        bloodGroup: 1,
        district: 1,
        upazila: 1,
        role: 1,
      })
      .sort({ createdAt: -1 })
      .toArray();

    return res.status(200).json({
      success: true,
      count: donors.length,
      donors: donors.map((d) => ({
        id: d._id.toString(),
        name: d.name,
        email: d.email,
        image: d.image || "",
        bloodGroup: d.bloodGroup || "N/A",
        district: d.district || "N/A",
        upazila: d.upazila || "N/A",
        role: d.role || "donor",
      })),
    });
  } catch (error) {
    console.error("searchDonors error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to search donors",
    });
  }
}

/**
 * GET /api/users - Admin: get all users with status filter & pagination
 */
async function getAllUsers(req, res) {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const { usersCollection } = await getCollections();

    const query = {};
    if (status && ["active", "blocked"].includes(status)) {
      query.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [users, total] = await Promise.all([
      usersCollection
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .toArray(),
      usersCollection.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      users: users.map((u) => ({
        id: u._id.toString(),
        name: u.name,
        email: u.email,
        image: u.image || "",
        bloodGroup: u.bloodGroup || "",
        district: u.district || "",
        upazila: u.upazila || "",
        role: u.role || "donor",
        status: u.status || "active",
        createdAt: u.createdAt,
      })),
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("getAllUsers error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch users",
    });
  }
}

/**
 * PATCH /api/users/:id/status - Admin: block or unblock user
 */
async function updateUserStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!["active", "blocked"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be either 'active' or 'blocked'",
      });
    }

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    if (id === req.user.id && status === "blocked") {
      return res.status(400).json({
        success: false,
        message: "Admin cannot block their own account",
      });
    }

    const { usersCollection } = await getCollections();
    const result = await usersCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status, updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.status(200).json({
      success: true,
      message: `User status updated to ${status}`,
    });
  } catch (error) {
    console.error("updateUserStatus error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update user status",
    });
  }
}

/**
 * PATCH /api/users/:id/role - Admin: make volunteer / make admin / set donor
 */
async function updateUserRole(req, res) {
  try {
    const { id } = req.params;
    const { role } = req.body || {};

    if (!["donor", "volunteer", "admin"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be 'donor', 'volunteer', or 'admin'",
      });
    }

    if (!ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    const { usersCollection } = await getCollections();
    const result = await usersCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { role, updatedAt: new Date() } }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    return res.status(200).json({
      success: true,
      message: `User role updated to ${role}`,
    });
  } catch (error) {
    console.error("updateUserRole error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update user role",
    });
  }
}

module.exports = {
  getMyProfile,
  updateMyProfile,
  searchDonors,
  getAllUsers,
  updateUserStatus,
  updateUserRole,
};
