require("dotenv").config({ path: require("node:path").resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const logger = require("../middleware/logger");
const { validateEnvironment } = require("../config/validateEnvironment");
const { createAdminAccount } = require("./createAdmin");
const { migrateAccountLinks } = require("./migrateAccountLinks");
const { seedMarketplace } = require("./seedMarketplace");

async function seed() {
  validateEnvironment();
  await mongoose.connect(process.env.MONGO_URI);
  try {
    const marketplace = await seedMarketplace();
    const linked = await migrateAccountLinks();
    const admin = await createAdminAccount();
    logger.info(
      { ...linked, ...marketplace, adminUserId: admin._id, adminEmail: admin.email },
      "TradeTrust seed completed"
    );
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seed().catch((error) => {
    logger.error({ err: error }, "TradeTrust seed failed");
    process.exitCode = 1;
  });
}

module.exports = { seed };
