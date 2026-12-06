function validateEnvironment(env = process.env) {
  const errors = [];
  if (!env.MONGO_URI?.trim()) errors.push("MONGO_URI is required");
  if (!env.JWT_SECRET?.trim()) errors.push("JWT_SECRET is required");
  if (
    env.NODE_ENV === "production" &&
    (env.JWT_SECRET || "").trim().length < 32
  ) {
    errors.push("JWT_SECRET must be at least 32 characters in production");
  }
  if (env.PORT && (!/^\d+$/.test(env.PORT) || Number(env.PORT) < 1 || Number(env.PORT) > 65535)) {
    errors.push("PORT must be an integer between 1 and 65535");
  }
  if (errors.length) {
    throw new Error(`Invalid environment configuration:\n- ${errors.join("\n- ")}`);
  }
  return true;
}

module.exports = { validateEnvironment };
