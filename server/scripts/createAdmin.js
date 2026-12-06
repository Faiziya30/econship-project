require("dotenv").config({ path: require("node:path").resolve(__dirname, "../.env") });
const mongoose = require("mongoose");
const User = require("../models/User");
const logger = require("../middleware/logger");
const { emailPattern } = require("../lib/identity");

async function createAdminAccount(env = process.env) {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD are required to create the administrator account");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("ADMIN_EMAIL must be a valid email address");
  }
  if (password.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters");
  }

  let user = await User.findOne({ email: emailPattern(email) });
  if (user && user.role !== "admin") {
    throw new Error("Refusing to promote an existing non-admin account; use a different ADMIN_EMAIL");
  }
  if (!user) user = new User({ email, name: "TradeTrust Administrator", role: "admin" });
  await user.setPassword(password);
  await user.save();
  return user;
}

async function main() {
  require("../config/validateEnvironment").validateEnvironment();
  await mongoose.connect(process.env.MONGO_URI);
  try {
    const user = await createAdminAccount();
    logger.info({ userId: user._id, email: user.email }, "Administrator account is ready");
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    logger.error({ err: error }, "Could not create administrator account");
    process.exitCode = 1;
  });
}

module.exports = { createAdminAccount };
