// models/Order.js
const mongoose = require("mongoose");
const { Schema } = mongoose;

const ItemSchema = new Schema({
  productId: String,
  name: String,
  title: String,
  image: String,
  price: Number,
  qty: Number,
});

const OrderSchema = new Schema(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
    },
    orderNumber: { type: String, unique: true, sparse: true, index: true },
    parentCheckoutId: { type: String, index: true },
    merchantId: { type: String, default: "demo-store" },
    items: { type: [ItemSchema], default: [] },
    amount: { type: Number, required: true },
    paymentOption: {
      type: String,
      enum: ["pay_now", "installment", "pay_later"],
      default: "pay_now",
    },
    // statuses normalized for installments & pay-later
    status: {
      type: String,
      enum: [
        "paid",
        "placed",
        "awaiting_review",
        "accepted",
        "rejected",
        "packed",
        "shipped",
        "out_for_delivery",
        "delivered",
        "cancelled",
        "returned",
        "pending",
        "installment_pending",
        "installment_partial",
        "installment_completed",
        "pay_later_pending",
        "pay_later_completed",
        "returned",
        "failed",
        "chargeback",
      ],
      default: "pending",
    },
    metadata: { type: Schema.Types.Mixed, default: {} },
    subtotal: Number,
    shipping: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: Number,
    address: { type: Schema.Types.Mixed, default: null },
    statusHistory: {
      type: [{
        status: String,
        at: { type: Date, default: Date.now },
        by: String,
        note: String,
      }],
      default: [],
    },
    rejectionReason: { type: String, default: "" },
    paymentStatus: { type: String, default: "pending" },
    trackingId: { type: String, default: "" },
    estimatedDelivery: Date,
    creditSnapshot: {
      score: Number,
      level: String,
      reasons: [String],
    },
    returnStatus: {
      type: String,
      enum: ["none", "requested", "approved", "rejected"],
      default: "none",
    },
    returnReason: { type: String, default: "" },
    returnRequestedAt: Date,
    returnApprovedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.models.Order || mongoose.model("Order", OrderSchema);
