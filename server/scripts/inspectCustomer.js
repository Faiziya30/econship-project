require("dotenv").config({ path: require("node:path").resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const Customer = require("../models/Customer");
const logger = require("../middleware/logger");

async function inspectCustomer(customerId) {
  if (!customerId) throw new Error("Usage: node scripts/inspectCustomer.js <customerId>");
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required");

  await mongoose.connect(process.env.MONGO_URI);
  try {
    const customer = await Customer.findById(customerId)
      .select("_id userId createdAt")
      .lean();
    logger.info(
      { customerId, found: Boolean(customer), userId: customer?.userId, createdAt: customer?.createdAt },
      "Customer lookup complete"
    );
    return customer;
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  inspectCustomer(process.argv[2]).catch((error) => {
    logger.error({ err: error }, "Customer lookup failed");
    process.exitCode = 1;
  });
}

module.exports = { inspectCustomer };
