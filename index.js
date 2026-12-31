const app = require("./src/app");
const config = require("./src/config/env");
const { connectDB } = require("./src/config/db");

// Connect eagerly in non-serverless environments
if (!process.env.VERCEL) {
  connectDB()
    .then(() => {
      app.listen(config.port, () => {
        console.log(
          `LifePulse Blood Donation API running on http://localhost:${config.port}`
        );
      });
    })
    .catch((err) => {
      console.error("Failed to connect to MongoDB Atlas:", err);
      process.exit(1);
    });
}

module.exports = app;
