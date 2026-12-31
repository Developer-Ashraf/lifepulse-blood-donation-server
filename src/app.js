const express = require("express");
const cors = require("cors");
const config = require("./config/env");

const authRoutes = require("./modules/auth/auth.routes");
const usersRoutes = require("./modules/users/users.routes");
const donationsRoutes = require("./modules/donations/donations.routes");
const statsRoutes = require("./modules/stats/stats.routes");
const fundingRoutes = require("./modules/funding/funding.routes");
const contactRoutes = require("./modules/contact/contact.routes");
const chatbotRoutes = require("./modules/chatbot/chatbot.routes");

const app = express();

const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3000",
  config.clientUrl,
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes(origin) ||
        origin.endsWith(".vercel.app") ||
        origin.startsWith("http://localhost:")
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

// Root & Health Check
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    service: "LifePulse Blood Donation API",
    status: "operational",
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/health", (req, res) => {
  res.status(200).json({ success: true, status: "ok" });
});

// Modular API Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/donation-requests", donationsRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/fundings", fundingRoutes);
app.use("/api/contacts", contactRoutes);
app.use("/api/chatbot", chatbotRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error("Unhandled Express Error:", err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

module.exports = app;
