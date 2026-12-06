const mongoose = require("mongoose");

const AdminSettingsSchema = new mongoose.Schema({
  key: { type: String, unique: true, default: "platform" },
  platformFeePercentage: { type: Number, min: 0, max: 100, default: 2 },
  creditTiers: [{ minScore: { type: Number, min: 0, max: 100 }, limit: { type: Number, min: 0 } }],
  fees: {
    payLaterRate: { type: Number, min: 0, max: 100, default: 0 },
    installmentRate: { type: Number, min: 0, max: 100, default: 0 },
    lateFeeRate: { type: Number, min: 0, max: 100, default: 0 },
  },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });

module.exports = mongoose.models.AdminSettings || mongoose.model("AdminSettings", AdminSettingsSchema);
