const mongoose = require("mongoose");
const { Schema } = mongoose;

const CheckoutSessionSchema = new Schema(
  {
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    idempotencyKey: { type: String, required: true, unique: true },
    orderGroupId: { type: String, required: true },
    orderIds: [{ type: Schema.Types.ObjectId, ref: "Order" }],
    paymentIntentId: { type: Schema.Types.ObjectId, ref: "PaymentIntent" },
    status: { type: String, enum: ["processing", "completed"], default: "processing", index: true },
    response: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.models.CheckoutSession || mongoose.model("CheckoutSession", CheckoutSessionSchema);