const mongoose = require("mongoose");
const { Schema } = mongoose;

const ReviewSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order" },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, trim: true, maxlength: 160, default: "" },
    body: { type: String, trim: true, maxlength: 3000, default: "" },
    verifiedPurchase: { type: Boolean, default: false },
    photos: { type: [String], default: [] },
    helpfulCustomerIds: [{ type: Schema.Types.ObjectId, ref: "Customer" }],
  },
  { timestamps: true }
);

ReviewSchema.index({ productId: 1, createdAt: -1 });
ReviewSchema.index({ productId: 1, customerId: 1 }, { unique: true });

module.exports = mongoose.models.Review || mongoose.model("Review", ReviewSchema);
