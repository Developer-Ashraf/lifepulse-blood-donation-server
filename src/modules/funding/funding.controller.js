const Stripe = require("stripe");
const crypto = require("crypto");
const config = require("../../config/env");
const { getCollections } = require("../../config/db");

function resolveClientUrl(req) {
  const origin = req.headers.origin;
  if (origin && origin.startsWith("http")) {
    return origin.replace(/\/$/, "");
  }
  return config.clientUrl.replace(/\/$/, "");
}

function resolveServerUrl(req) {
  const proto = req.headers["x-forwarded-proto"] || req.protocol || "http";
  const host = req.headers["x-forwarded-host"] || req.get("host");
  return `${proto}://${host}`;
}

/**
 * GET /api/fundings - Private: tabular list of all paid fundings with pagination
 */
async function getAllFundings(req, res) {
  try {
    const { page = 1, limit = 10 } = req.query;
    const { fundingsCollection } = await getCollections();

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * limitNum;

    const query = { status: "paid" };

    const [fundings, total, totalAgg] = await Promise.all([
      fundingsCollection
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .toArray(),
      fundingsCollection.countDocuments(query),
      fundingsCollection
        .aggregate([
          { $match: query },
          { $group: { _id: null, totalAmount: { $sum: "$amount" } } },
        ])
        .toArray(),
    ]);

    return res.status(200).json({
      success: true,
      fundings,
      totalFunding: totalAgg[0]?.totalAmount || 0,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error("getAllFundings error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch fundings",
    });
  }
}

/**
 * POST /api/fundings/create-checkout-session - Supports Stripe or SSLCommerz
 */
async function createCheckoutSession(req, res) {
  try {
    const { amount } = req.body || {};
    const numericAmount = Number(amount);

    if (!numericAmount || Number.isNaN(numericAmount) || numericAmount < 1) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid funding amount (minimum 1).",
      });
    }

    const { fundingsCollection } = await getCollections();
    const clientUrl = resolveClientUrl(req);
    const serverUrl = resolveServerUrl(req);
    const tranId = `LPF_${Date.now()}_${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    // 1. Prefer SSLCommerz if configured
    if (config.sslczStoreId && config.sslczStorePasswd) {
      const sslEndpoint = config.sslczIsLive
        ? "https://securepay.sslcommerz.com/gwprocess/v4/api.php"
        : "https://sandbox.sslcommerz.com/gwprocess/v4/api.php";

      const params = new URLSearchParams({
        store_id: config.sslczStoreId,
        store_passwd: config.sslczStorePasswd,
        total_amount: String(numericAmount),
        currency: "BDT",
        tran_id: tranId,
        success_url: `${serverUrl}/api/fundings/ssl-success/${tranId}?clientUrl=${encodeURIComponent(clientUrl)}`,
        fail_url: `${serverUrl}/api/fundings/ssl-fail/${tranId}?clientUrl=${encodeURIComponent(clientUrl)}`,
        cancel_url: `${serverUrl}/api/fundings/ssl-cancel/${tranId}?clientUrl=${encodeURIComponent(clientUrl)}`,
        ipn_url: `${serverUrl}/api/fundings/ssl-success/${tranId}`,
        shipping_method: "NO",
        product_name: "LifePulse Blood Donation Fund",
        product_category: "Donation",
        product_profile: "non-physical-goods",
        cus_name: req.user.name || "Donor",
        cus_email: req.user.email,
        cus_add1: req.user.district || "Dhaka",
        cus_city: req.user.district || "Dhaka",
        cus_country: "Bangladesh",
        cus_phone: "01700000000",
      });

      const sslRes = await fetch(sslEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      });
      const sslData = await sslRes.json();

      if (sslData?.GatewayPageURL) {
        await fundingsCollection.insertOne({
          userName: req.user.name,
          userEmail: req.user.email,
          userAvatar: req.user.image || "",
          amount: numericAmount,
          currency: "BDT",
          transactionId: tranId,
          paymentMethod: "sslcommerz",
          status: "pending",
          createdAt: new Date(),
        });

        return res.status(200).json({
          success: true,
          gateway: "sslcommerz",
          url: sslData.GatewayPageURL,
          transactionId: tranId,
        });
      }
    }

    // 2. Use Stripe Checkout if STRIPE_SECRET_KEY is configured
    if (config.stripeSecretKey) {
      const stripe = new Stripe(config.stripeSecretKey);
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        mode: "payment",
        customer_email: req.user.email,
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: "LifePulse Blood Donation Organization Fund",
                description:
                  "Voluntary financial contribution supporting blood donation drives and emergency blood logistics.",
              },
              unit_amount: Math.round(numericAmount * 100),
            },
            quantity: 1,
          },
        ],
        metadata: {
          userEmail: req.user.email,
          userName: req.user.name,
          tranId,
        },
        success_url: `${clientUrl}/funding?status=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${clientUrl}/funding?status=canceled`,
      });

      await fundingsCollection.insertOne({
        userName: req.user.name,
        userEmail: req.user.email,
        userAvatar: req.user.image || "",
        amount: numericAmount,
        currency: "USD",
        transactionId: tranId,
        stripeSessionId: session.id,
        paymentMethod: "stripe",
        status: "pending",
        createdAt: new Date(),
      });

      return res.status(200).json({
        success: true,
        gateway: "stripe",
        url: session.url,
        sessionId: session.id,
      });
    }

    return res.status(400).json({
      success: false,
      message:
        "Payment gateway credentials (Stripe or SSLCommerz) are not configured on the server yet.",
    });
  } catch (error) {
    console.error("createCheckoutSession error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to initialize funding payment",
    });
  }
}

/**
 * POST /api/fundings/verify-stripe - Verify Stripe Checkout Session and mark paid
 */
async function verifyStripeFunding(req, res) {
  try {
    const { sessionId } = req.body || {};
    if (!sessionId) {
      return res
        .status(400)
        .json({ success: false, message: "Missing Stripe sessionId" });
    }

    if (!config.stripeSecretKey) {
      return res
        .status(400)
        .json({ success: false, message: "Stripe is not configured" });
    }

    const stripe = new Stripe(config.stripeSecretKey);
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    if (session.payment_status !== "paid") {
      return res.status(400).json({
        success: false,
        message: "Payment has not been completed yet",
      });
    }

    const { fundingsCollection } = await getCollections();
    const existing = await fundingsCollection.findOne({
      stripeSessionId: sessionId,
    });

    if (existing) {
      if (existing.status !== "paid") {
        await fundingsCollection.updateOne(
          { stripeSessionId: sessionId },
          { $set: { status: "paid", paidAt: new Date() } }
        );
      }
      return res.status(200).json({
        success: true,
        message: "Thank you for your generous funding contribution!",
        funding: { ...existing, status: "paid" },
      });
    }

    const newFunding = {
      userName: session.metadata?.userName || req.user.name,
      userEmail: session.metadata?.userEmail || req.user.email,
      userAvatar: req.user.image || "",
      amount: (session.amount_total || 0) / 100,
      currency: "USD",
      transactionId: session.metadata?.tranId || session.id,
      stripeSessionId: sessionId,
      paymentMethod: "stripe",
      status: "paid",
      createdAt: new Date(),
      paidAt: new Date(),
    };

    await fundingsCollection.insertOne(newFunding);

    return res.status(200).json({
      success: true,
      message: "Thank you for your generous funding contribution!",
      funding: newFunding,
    });
  } catch (error) {
    console.error("verifyStripeFunding error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to verify Stripe payment",
    });
  }
}

/**
 * SSLCommerz Callback Handlers
 */
async function handleSslSuccess(req, res) {
  try {
    const { tranId } = req.params;
    const clientUrl = req.query.clientUrl || config.clientUrl;
    const { fundingsCollection } = await getCollections();

    await fundingsCollection.updateOne(
      { transactionId: tranId },
      { $set: { status: "paid", paidAt: new Date() } }
    );

    return res.redirect(`${clientUrl}/funding?status=success&tran_id=${tranId}`);
  } catch (error) {
    console.error("handleSslSuccess error:", error);
    return res.redirect(`${config.clientUrl}/funding?status=failed`);
  }
}

async function handleSslFail(req, res) {
  const { tranId } = req.params;
  const clientUrl = req.query.clientUrl || config.clientUrl;
  try {
    const { fundingsCollection } = await getCollections();
    await fundingsCollection.updateOne(
      { transactionId: tranId },
      { $set: { status: "failed" } }
    );
  } catch {}
  return res.redirect(`${clientUrl}/funding?status=failed`);
}

async function handleSslCancel(req, res) {
  const { tranId } = req.params;
  const clientUrl = req.query.clientUrl || config.clientUrl;
  try {
    const { fundingsCollection } = await getCollections();
    await fundingsCollection.updateOne(
      { transactionId: tranId },
      { $set: { status: "canceled" } }
    );
  } catch {}
  return res.redirect(`${clientUrl}/funding?status=canceled`);
}

module.exports = {
  getAllFundings,
  createCheckoutSession,
  verifyStripeFunding,
  handleSslSuccess,
  handleSslFail,
  handleSslCancel,
};
