const mongoose = require("mongoose");
const { Schema } = mongoose;

const MerchantCustomerProfileSchema = new Schema({
  merchantId: { type: Schema.Types.ObjectId, ref: "Merchant", required: true },
  customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
  tag: { type: String, enum: ["Trusted", "Watch", "Blocked"], default: "Watch" },
  notes: { type: String, trim: true, maxlength: 1000, default: "" },
  blocked: { type: Boolean, default: false },
}, { timestamps: true });

MerchantCustomerProfileSchema.index({ merchantId: 1, customerId: 1 }, { unique: true });

module.exports = mongoose.models.MerchantCustomerProfile || mongoose.model("MerchantCustomerProfile", MerchantCustomerProfileSchema);