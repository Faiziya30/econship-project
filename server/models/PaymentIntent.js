const mongoose = require("mongoose");
const { Schema } = mongoose;

const PaymentIntentSchema = new Schema(
  {
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    orderGroupId: { type: String, required: true, index: true },
    orderIds: [{ type: Schema.Types.ObjectId, ref: "Order" }],
    amount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["requires_payment", "processing", "succeeded", "failed"],
      default: "requires_payment",
      index: true,
    },
    method: { type: String, enum: ["card", "upi", "netbanking"], default: "card" },
    failureReason: { type: String, default: "" },
    idempotencyKey: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, index: true },
    couponCode: { type: String, default: "" },
    addressSnapshot: { type: Schema.Types.Mixed, default: null },
    paymentOption: { type: String, enum: ["pay_now", "pay_later", "installment"], default: "pay_now" },
  },
  { timestamps: true }
);

module.exports = mongoose.models.PaymentIntent || mongoose.model("PaymentIntent", PaymentIntentSchema);