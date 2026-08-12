const mongoose = require("mongoose");
const logger = require("../utils/logger");

/**
 * Connects to MongoDB with a short retry/backoff loop before giving up —
 * ride out a transient DNS/network blip during boot instead of crashing
 * immediately. Final failure behavior (process.exit(1)) is unchanged so
 * process managers (PM2/Docker/systemd) still restart the app the same way
 * they always have.
 */
const MAX_RETRIES = Number(process.env.DB_CONNECT_MAX_RETRIES) || 5;
const RETRY_DELAY_MS = Number(process.env.DB_CONNECT_RETRY_DELAY_MS) || 2000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const connectDB = async () => {
  let attempt = 0;
  while (attempt < MAX_RETRIES) {
    attempt += 1;
    try {
      const conn = await mongoose.connect(process.env.MONGO_URI);
      logger.info(`MongoDB connected: ${conn.connection.host}`);
      break;
    } catch (err) {
      logger.error(`MongoDB connection attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}`);
      if (attempt >= MAX_RETRIES) {
        logger.error("MongoDB connection failed after max retries — exiting");
        process.exit(1);
      }
      await sleep(RETRY_DELAY_MS * attempt);
    }
  }

  // Log (don't crash on) connection loss after initial success — Mongoose
  // will automatically try to reconnect on its own.
  mongoose.connection.on("disconnected", () => {
    logger.warn("MongoDB disconnected — Mongoose will attempt to reconnect");
  });
  mongoose.connection.on("reconnected", () => {
    logger.info("MongoDB reconnected");
  });
  mongoose.connection.on("error", (err) => {
    logger.error({ err: err.message }, "MongoDB connection error");
  });
};

module.exports = connectDB;
