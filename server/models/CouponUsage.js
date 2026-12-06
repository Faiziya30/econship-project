const mongoose = require("mongoose");
const { Schema } = mongoose;

const CouponUsageSchema = new Schema(
  {
    couponId: { type: Schema.Types.ObjectId, ref: "Coupon", required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    orderGroupId: { type: String, required: true, unique: true },
    status: { type: String, enum: ["reserved", "redeemed"], default: "reserved" },
    discount: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

CouponUsageSchema.index({ couponId: 1, customerId: 1, status: 1 });

module.exports = mongoose.models.CouponUsage || mongoose.model("CouponUsage", CouponUsageSchema);