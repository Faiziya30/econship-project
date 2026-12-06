const mongoose = require("mongoose");
const schema = new mongoose.Schema({ customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true, unique: true }, productIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }] }, { timestamps: true });
module.exports = mongoose.models.Wishlist || mongoose.model("Wishlist", schema);
