const mongoose = require("mongoose");
const schema = new mongoose.Schema({ customerId: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", index: true }, query: { type: String, required: true, trim: true, maxlength: 100 }, normalized: { type: String, required: true, index: true } }, { timestamps: true });
schema.index({ createdAt: -1 });
module.exports = mongoose.models.SearchQuery || mongoose.model("SearchQuery", schema);
