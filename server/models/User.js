const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const UserSchema = new mongoose.Schema({
  name: { type: String },
  email: { type: String, unique: true, required: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ["customer", "merchant", "admin"], default: "customer" },
  isActive: { type: Boolean, default: true, index: true },
  suspendedAt: Date,
  suspensionReason: { type: String, default: "" },
  createdAt: { type: Date, default: Date.now },
});

// helper to set password
UserSchema.methods.setPassword = async function (password) {
  if (typeof password !== "string" || password.length < 8) {
    throw new Error("Password must be at least 8 characters");
  }
  this.passwordHash = await bcrypt.hash(password, 10);
};

// helper to check password
UserSchema.methods.validatePassword = async function (password) {
  return bcrypt.compare(password, this.passwordHash);
};

module.exports = mongoose.model("User", UserSchema);
