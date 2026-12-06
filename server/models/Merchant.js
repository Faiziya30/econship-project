const mongoose = require("mongoose");
const { Schema } = mongoose;

const MerchantSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    payLaterThreshold: { type: Number, min: 0, max: 100, default: 70 },
    isDefaultStore: { type: Boolean, default: false },
    storeName: { type: String, trim: true, maxlength: 120 },
    slug: { type: String, trim: true, lowercase: true, unique: true, sparse: true },
    logoUrl: { type: String, trim: true, default: "" },
    description: { type: String, trim: true, maxlength: 3000, default: "" },
    city: { type: String, trim: true, default: "" },
    gstin: { type: String, trim: true, uppercase: true },
    status: { type: String, enum: ["pending", "approved", "suspended", "rejected"], default: "pending" },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    payLaterEnabled: { type: Boolean, default: true },
    installmentEnabled: { type: Boolean, default: true },
    minScorePayLater: { type: Number, min: 0, max: 100, default: 70 },
    minScoreInstallment: { type: Number, min: 0, max: 100, default: 40 },
    autoAcceptAboveScore: { type: Number, min: 0, max: 100, default: null },
    requireDepositBelowScore: { type: Number, min: 0, max: 100, default: null },
    maxOrderValueForBNPL: { type: Number, min: 0, default: 100000 },
    reviewNote: { type: String, trim: true, maxlength: 1000, default: "" },
    reviewedBy: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
  },
  { timestamps: true }
);

MerchantSchema.index({ status: 1, slug: 1 });
MerchantSchema.index(
  { isDefaultStore: 1 },
  { unique: true, partialFilterExpression: { isDefaultStore: true } }
);

module.exports = mongoose.models.Merchant || mongoose.model("Merchant", MerchantSchema);
