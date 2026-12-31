const { ObjectId } = require("mongodb");
const { getCollections } = require("../../config/db");

const VALID_BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const VALID_STATUSES = ["pending", "inprogress", "done", "canceled"];

/**
 * GET /api/donation-requests/pending - Public: only pending donation requests
 */
async function getPendingRequests(req, res) {
  try {
    const { bloodGroup, page = 1, limit = 12 } = req.query;
    const { donationRequestsCollection } = await getCollections();

    const query = { status: "pending" };
    if (bloodGroup && VALID_BLOOD_GROUPS.includes(bloodGroup)) {
      query.bloodGroup = bloodGroup;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [requests, total] = await Promise.all([
      donationRequestsCollection
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .toArray(),
      donationRequestsCollection.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      requests,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("getPendingRequests error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load pending donation requests",
    });
  }
}

/**
 * GET /api/donation-requests/my - Private: logged-in user's own requests
 */
async function getMyDonationRequests(req, res) {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const { donationRequestsCollection } = await getCollections();

    const query = { requesterEmail: req.user.email };
    if (status && VALID_STATUSES.includes(status)) {
      query.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(50, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [requests, total] = await Promise.all([
      donationRequestsCollection
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .toArray(),
      donationRequestsCollection.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      requests,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("getMyDonationRequests error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch your donation requests",
    });
  }
}

/**
 * GET /api/donation-requests/all - Admin & Volunteer: all users' requests
 */
async function getAllDonationRequests(req, res) {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const { donationRequestsCollection } = await getCollections();

    const query = {};
    if (status && VALID_STATUSES.includes(status)) {
      query.status = status;
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const [requests, total] = await Promise.all([
      donationRequestsCollection
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .toArray(),
      donationRequestsCollection.countDocuments(query),
    ]);

    return res.status(200).json({
      success: true,
      requests,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("getAllDonationRequests error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch all donation requests",
    });
  }
}

/**
 * GET /api/donation-requests/:id - Private: full details of one donation request
 */
async function getDonationRequestById(req, res) {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid donation request ID" });
    }

    const { donationRequestsCollection } = await getCollections();
    const request = await donationRequestsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!request) {
      return res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
    }

    return res.status(200).json({
      success: true,
      request,
    });
  } catch (error) {
    console.error("getDonationRequestById error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load donation request details",
    });
  }
}

/**
 * POST /api/donation-requests - Private + Active User only: create donation request
 */
async function createDonationRequest(req, res) {
  try {
    const {
      recipientName,
      recipientDistrict,
      recipientUpazila,
      hospitalName,
      fullAddress,
      bloodGroup,
      donationDate,
      donationTime,
      requestMessage,
    } = req.body || {};

    if (
      !recipientName ||
      !recipientDistrict ||
      !recipientUpazila ||
      !hospitalName ||
      !fullAddress ||
      !bloodGroup ||
      !donationDate ||
      !donationTime ||
      !requestMessage
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required to create a donation request",
      });
    }

    if (!VALID_BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({
        success: false,
        message: "Invalid blood group selected",
      });
    }

    const { donationRequestsCollection } = await getCollections();
    const now = new Date();

    const newRequest = {
      requesterName: req.user.name,
      requesterEmail: req.user.email,
      recipientName: recipientName.trim(),
      recipientDistrict: recipientDistrict.trim(),
      recipientUpazila: recipientUpazila.trim(),
      hospitalName: hospitalName.trim(),
      fullAddress: fullAddress.trim(),
      bloodGroup,
      donationDate,
      donationTime,
      requestMessage: requestMessage.trim(),
      status: "pending", // Always default to pending per requirements
      donorName: null,
      donorEmail: null,
      createdAt: now,
      updatedAt: now,
    };

    const result = await donationRequestsCollection.insertOne(newRequest);

    return res.status(201).json({
      success: true,
      message: "Blood donation request created successfully",
      request: { ...newRequest, _id: result.insertedId },
    });
  } catch (error) {
    console.error("createDonationRequest error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create donation request",
    });
  }
}

/**
 * PATCH /api/donation-requests/:id - Request Owner or Admin ONLY (Volunteers restricted)
 */
async function updateDonationRequest(req, res) {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid donation request ID" });
    }

    const { donationRequestsCollection } = await getCollections();
    const existing = await donationRequestsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
    }

    const isOwner = existing.requesterEmail === req.user.email;
    const isAdmin = req.user.role === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to edit this request",
      });
    }

    const {
      recipientName,
      recipientDistrict,
      recipientUpazila,
      hospitalName,
      fullAddress,
      bloodGroup,
      donationDate,
      donationTime,
      requestMessage,
    } = req.body || {};

    const updateDoc = { updatedAt: new Date() };
    if (recipientName) updateDoc.recipientName = recipientName.trim();
    if (recipientDistrict) updateDoc.recipientDistrict = recipientDistrict.trim();
    if (recipientUpazila) updateDoc.recipientUpazila = recipientUpazila.trim();
    if (hospitalName) updateDoc.hospitalName = hospitalName.trim();
    if (fullAddress) updateDoc.fullAddress = fullAddress.trim();
    if (bloodGroup && VALID_BLOOD_GROUPS.includes(bloodGroup))
      updateDoc.bloodGroup = bloodGroup;
    if (donationDate) updateDoc.donationDate = donationDate;
    if (donationTime) updateDoc.donationTime = donationTime;
    if (requestMessage) updateDoc.requestMessage = requestMessage.trim();

    await donationRequestsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateDoc }
    );

    const updated = await donationRequestsCollection.findOne({
      _id: new ObjectId(id),
    });

    return res.status(200).json({
      success: true,
      message: "Donation request updated successfully",
      request: updated,
    });
  } catch (error) {
    console.error("updateDonationRequest error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update donation request",
    });
  }
}

/**
 * PATCH /api/donation-requests/:id/donate - Confirm donation: pending -> inprogress
 */
async function confirmDonation(req, res) {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid donation request ID" });
    }

    const { donationRequestsCollection } = await getCollections();
    const existing = await donationRequestsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
    }

    if (existing.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending donation requests can be accepted",
      });
    }

    await donationRequestsCollection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          status: "inprogress",
          donorName: req.user.name,
          donorEmail: req.user.email,
          updatedAt: new Date(),
        },
      }
    );

    const updated = await donationRequestsCollection.findOne({
      _id: new ObjectId(id),
    });

    return res.status(200).json({
      success: true,
      message: "Thank you! Donation confirmed and marked as in-progress.",
      request: updated,
    });
  } catch (error) {
    console.error("confirmDonation error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to confirm donation",
    });
  }
}

/**
 * PATCH /api/donation-requests/:id/status - Update status
 * - Admin & Volunteer: can change status to any valid status
 * - Request Owner (Donor): can change from inprogress -> done or canceled
 */
async function updateDonationStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body || {};

    if (!ObjectId.isValid(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid donation request ID" });
    }

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status value",
      });
    }

    const { donationRequestsCollection } = await getCollections();
    const existing = await donationRequestsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
    }

    const isOwner = existing.requesterEmail === req.user.email;
    const isAdminOrVolunteer =
      req.user.role === "admin" || req.user.role === "volunteer";

    if (!isAdminOrVolunteer) {
      if (!isOwner) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: Not authorized to update this request status",
        });
      }
      if (
        existing.status !== "inprogress" ||
        !["done", "canceled"].includes(status)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Donors can only change status from 'inprogress' to 'done' or 'canceled'",
        });
      }
    }

    const updateFields = { status, updatedAt: new Date() };
    if (status === "pending") {
      updateFields.donorName = null;
      updateFields.donorEmail = null;
    }

    await donationRequestsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updateFields }
    );

    return res.status(200).json({
      success: true,
      message: `Donation status updated to ${status}`,
    });
  } catch (error) {
    console.error("updateDonationStatus error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to update donation status",
    });
  }
}

/**
 * DELETE /api/donation-requests/:id - Request Owner or Admin ONLY (Volunteers restricted)
 */
async function deleteDonationRequest(req, res) {
  try {
    const { id } = req.params;
    if (!ObjectId.isValid(id)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid donation request ID" });
    }

    const { donationRequestsCollection } = await getCollections();
    const existing = await donationRequestsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!existing) {
      return res
        .status(404)
        .json({ success: false, message: "Donation request not found" });
    }

    const isOwner = existing.requesterEmail === req.user.email;
    const isAdmin = req.user.role === "admin";

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: You do not have permission to delete this request",
      });
    }

    await donationRequestsCollection.deleteOne({ _id: new ObjectId(id) });

    return res.status(200).json({
      success: true,
      message: "Donation request deleted successfully",
    });
  } catch (error) {
    console.error("deleteDonationRequest error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete donation request",
    });
  }
}

module.exports = {
  getPendingRequests,
  getMyDonationRequests,
  getAllDonationRequests,
  getDonationRequestById,
  createDonationRequest,
  updateDonationRequest,
  confirmDonation,
  updateDonationStatus,
  deleteDonationRequest,
};
