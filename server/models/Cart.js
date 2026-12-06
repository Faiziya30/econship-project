const mongoose = require("mongoose");
const { Schema } = mongoose;

const CartItemSchema = new Schema({
  productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
  qty: { type: Number, required: true, min: 1, max: 99 },
}, { _id: false });

const CartSchema = new Schema({
  customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true, unique: true },
  items: { type: [CartItemSchema], default: [] },
}, { timestamps: true });

module.exports = mongoose.models.Cart || mongoose.model("Cart", CartSchema);