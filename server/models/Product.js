const mongoose = require("mongoose");
const { Schema } = mongoose;

const ProductSchema = new Schema(
  {
    merchantId: { type: Schema.Types.ObjectId, ref: "Merchant", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    slug: { type: String, required: true, trim: true, lowercase: true, unique: true },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    category: { type: String, required: true, trim: true, index: true },
    brand: { type: String, trim: true, default: "" },
    images: { type: [String], default: [] },
    price: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    sku: { type: String, trim: true, default: "" },
    tags: { type: [String], default: [] },
    specs: { type: Map, of: String, default: {} },
    status: { type: String, enum: ["active", "draft", "archived"], default: "draft", index: true },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    reviewCount: { type: Number, min: 0, default: 0 },
    source: {
      provider: { type: String, trim: true, default: "" },
      sourceId: { type: String, trim: true, default: "" },
      sourceUrl: { type: String, trim: true, default: "" },
      licence: { type: String, trim: true, default: "" },
      importedAt: { type: Date },
    },
  },
  { timestamps: true }
);

ProductSchema.index({ title: "text", description: "text", tags: "text" });
ProductSchema.index({ merchantId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.models.Product || mongoose.model("Product", ProductSchema);
