require("dotenv").config();
const mongoose = require("mongoose");
const logger = require("./middleware/logger");

const connectToDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error("MONGO_URI is required. Add a reachable MongoDB connection string to server/.env.");
  }

  try {
    await mongoose.connect(mongoUri);
    logger.info("MongoDB connection successful");
    return mongoose.connection;
  } catch (err) {
    logger.error({ err }, "MongoDB connection failed");
    throw err;
  }
};

module.exports = connectToDB;
