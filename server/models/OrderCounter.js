const mongoose = require("mongoose");

const OrderCounterSchema = new mongoose.Schema({
  day: { type: String, required: true, unique: true },
  sequence: { type: Number, required: true, default: 0 },
});

module.exports = mongoose.models.OrderCounter || mongoose.model("OrderCounter", OrderCounterSchema);
