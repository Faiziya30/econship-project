const mongoose = require("mongoose");

const SuspiciousActivitySchema = new mongoose.Schema({
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
  type: { type: String, enum: ["rapid_repayment", "failed_payment", "rapid_burst", "high_returns", "repeat_late"], required: true, index: true },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  fingerprint: { type: String, unique: true, sparse: true },
  status: { type: String, enum: ["detected", "notified", "escalated", "resolved"], default: "detected", index: true },
  resolvedAt: Date,
  resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

SuspiciousActivitySchema.index({ createdAt: -1 });
module.exports = mongoose.models.SuspiciousActivity || mongoose.model("SuspiciousActivity", SuspiciousActivitySchema);
