require("dotenv").config();

const config = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGODB_URI,
  dbName: process.env.DB_NAME || "lifepulse_db",
  jwtSecret:
    process.env.JWT_SECRET ||
    "lifepulse_jwt_super_secret_2026_blood_donation_secure_key",
  clientUrl:
    process.env.CLIENT_URL ||
    "https://lifepulse-blood-donation-client.vercel.app",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY || "",
  sslczStoreId: process.env.SSLCZ_STORE_ID || "",
  sslczStorePasswd: process.env.SSLCZ_STORE_PASSWD || "",
  sslczIsLive: process.env.SSLCZ_IS_LIVE === "true",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
};

module.exports = config;
