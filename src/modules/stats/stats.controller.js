const { getCollections } = require("../../config/db");

/**
 * GET /api/stats/dashboard - Admin & Volunteer statistics + daily/weekly/monthly charts
 */
async function getDashboardStats(req, res) {
  try {
    const { usersCollection, donationRequestsCollection, fundingsCollection } =
      await getCollections();

    const [
      totalUsers,
      totalDonors,
      totalDonationRequests,
      fundingAgg,
      statusAgg,
      allRequests,
    ] = await Promise.all([
      usersCollection.countDocuments({}),
      usersCollection.countDocuments({ role: "donor" }),
      donationRequestsCollection.countDocuments({}),
      fundingsCollection
        .aggregate([
          { $match: { status: "paid" } },
          { $group: { _id: null, total: { $sum: "$amount" } } },
        ])
        .toArray(),
      donationRequestsCollection
        .aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
        .toArray(),
      donationRequestsCollection
        .find({})
        .project({ createdAt: 1, donationDate: 1, status: 1, bloodGroup: 1 })
        .toArray(),
    ]);

    const totalFunding = fundingAgg[0]?.total || 0;

    const statusBreakdown = {
      pending: 0,
      inprogress: 0,
      done: 0,
      canceled: 0,
    };
    for (const item of statusAgg) {
      if (item._id && item._id in statusBreakdown) {
        statusBreakdown[item._id] = item.count;
      }
    }

    // Build Daily (last 7 days), Weekly (last 4 weeks), Monthly (last 6 months) chart data
    const now = new Date();

    // Daily (last 7 days)
    const dailyMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      dailyMap.set(key, { label, requests: 0 });
    }

    // Weekly (last 4 weeks)
    const weeklyData = [
      { label: "3 Weeks Ago", requests: 0 },
      { label: "2 Weeks Ago", requests: 0 },
      { label: "Last Week", requests: 0 },
      { label: "This Week", requests: 0 },
    ];

    // Monthly (last 6 months)
    const monthlyMap = new Map();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { month: "short" });
      monthlyMap.set(key, { label, requests: 0 });
    }

    for (const reqDoc of allRequests) {
      const created = reqDoc.createdAt ? new Date(reqDoc.createdAt) : now;
      const dateKey = created.toISOString().slice(0, 10);
      if (dailyMap.has(dateKey)) {
        dailyMap.get(dateKey).requests += 1;
      }

      const diffDays = Math.floor((now - created) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0 && diffDays < 7) weeklyData[3].requests += 1;
      else if (diffDays >= 7 && diffDays < 14) weeklyData[2].requests += 1;
      else if (diffDays >= 14 && diffDays < 21) weeklyData[1].requests += 1;
      else if (diffDays >= 21 && diffDays < 28) weeklyData[0].requests += 1;

      const monthKey = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, "0")}`;
      if (monthlyMap.has(monthKey)) {
        monthlyMap.get(monthKey).requests += 1;
      }
    }

    return res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        totalDonors,
        totalFunding,
        totalDonationRequests,
        statusBreakdown,
        charts: {
          daily: Array.from(dailyMap.values()),
          weekly: weeklyData,
          monthly: Array.from(monthlyMap.values()),
        },
      },
    });
  } catch (error) {
    console.error("getDashboardStats error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to load dashboard statistics",
    });
  }
}

/**
 * GET /api/stats/public - Public impact metrics for home page
 */
async function getPublicStats(req, res) {
  try {
    const { usersCollection, donationRequestsCollection } =
      await getCollections();

    const [totalDonors, totalRequests, completedDonations] = await Promise.all([
      usersCollection.countDocuments({ status: { $ne: "blocked" } }),
      donationRequestsCollection.countDocuments({}),
      donationRequestsCollection.countDocuments({ status: "done" }),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalDonors,
        totalRequests,
        completedDonations,
      },
    });
  } catch (error) {
    console.error("getPublicStats error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch public stats",
    });
  }
}

module.exports = { getDashboardStats, getPublicStats };
