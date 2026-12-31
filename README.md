# LifePulse — Blood Donation Application (Server API)

A modular Express.js + MongoDB Atlas REST API powering the **LifePulse Blood Donation Platform** (Assignment-10_CAT_0002).

## Live Deployment
- **Server Live API:** https://lifepulse-blood-donation-server.vercel.app
- **Client Live App:** https://lifepulse-blood-donation-client.vercel.app

## Purpose
Provides secure, role-based backend services for blood donor registration sync, blood donation request lifecycle management, donor search, organization funding (Stripe & SSLCommerz), analytics aggregations, contact inquiries, and an AI-powered blood donation chatbot.

## Key Features
- **Modular Architecture:** Separated into `auth`, `users`, `donations`, `stats`, `funding`, `contact`, and `chatbot` modules.
- **JWT & Role-Based Access Control:** Verifies signed JWT tokens and Better-Auth sessions with `verifyToken`, `verifyAdmin`, `verifyAdminOrVolunteer`, and `verifyActiveUser` middlewares.
- **Blood Donation Lifecycle:** `pending` → `inprogress` → `done` / `canceled`, with strict permission separation between Donors, Volunteers, and Admins.
- **Funding Gateway Integration:** Supports both Stripe Checkout and SSLCommerz Sandbox.
- **Dashboard Analytics:** Aggregated donor counts, total funding, and daily/weekly/monthly donation request trends.
- **AI Blood Donation Chatbot:** Powered by Gemini API with structured medical disclaimers and reliable fallback guidance.

## Tech Stack & NPM Packages
- `express` — REST API framework
- `mongodb` — Official MongoDB Atlas native Node.js driver
- `jsonwebtoken` — JWT signing and verification
- `cors` — Cross-origin resource sharing middleware
- `dotenv` — Environment variable management
- `stripe` — Stripe Checkout payment integration

## Environment Variables
Create a `.env` file using `.env.example`:
- `PORT`
- `MONGODB_URI`
- `DB_NAME`
- `JWT_SECRET`
- `CLIENT_URL`
- `STRIPE_SECRET_KEY` / `SSLCZ_STORE_ID` & `SSLCZ_STORE_PASSWD`
- `GEMINI_API_KEY`
