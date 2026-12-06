const mongoose = require("mongoose");
const schema = new mongoose.Schema({ customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true }, productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true }, notifiedAt: Date }, { timestamps: true });
schema.index({ customerId: 1, productId: 1 }, { unique: true });
module.exports = mongoose.models.StockAlert || mongoose.model("StockAlert", schema);
