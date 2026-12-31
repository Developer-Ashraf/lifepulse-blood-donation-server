const { MongoClient } = require("mongodb");
const config = require("./env");

let cachedClient = null;
let cachedDb = null;

async function connectDB() {
  if (cachedDb && cachedClient) {
    return { client: cachedClient, db: cachedDb };
  }

  if (!config.mongoUri) {
    throw new Error("MONGODB_URI is not defined in environment variables.");
  }

  const client = new MongoClient(config.mongoUri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
  });

  await client.connect();
  const db = client.db(config.dbName);

  cachedClient = client;
  cachedDb = db;

  return { client, db };
}

async function getCollections() {
  const { db } = await connectDB();
  return {
    db,
    usersCollection: db.collection("user"),
    sessionsCollection: db.collection("session"),
    accountsCollection: db.collection("account"),
    donationRequestsCollection: db.collection("donationRequests"),
    fundingsCollection: db.collection("fundings"),
    contactsCollection: db.collection("contacts"),
  };
}

module.exports = { connectDB, getCollections };
