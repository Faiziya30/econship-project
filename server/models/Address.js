const mongoose = require("mongoose");
const { Schema } = mongoose;

const AddressSchema = new Schema(
  {
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    label: { type: String, trim: true, maxlength: 40, default: "Home" },
    recipient: { type: String, trim: true, required: true, maxlength: 120 },
    phone: { type: String, trim: true, required: true },
    line1: { type: String, trim: true, required: true, maxlength: 200 },
    line2: { type: String, trim: true, maxlength: 200, default: "" },
    city: { type: String, trim: true, required: true, maxlength: 100 },
    state: { type: String, trim: true, required: true, maxlength: 100 },
    postalCode: { type: String, trim: true, required: true, match: /^\d{6}$/ },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

AddressSchema.index({ customerId: 1, isDefault: 1 });

module.exports = mongoose.models.Address || mongoose.model("Address", AddressSchema);