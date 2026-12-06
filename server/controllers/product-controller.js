const mongoose = require("mongoose");
const Merchant = require("../models/Merchant");
const Product = require("../models/Product");
const Review = require("../models/Review");

const PAGE_SIZE_MAX = 48;

function badRequest(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

function parseBoundedNumber(value, name) {
  if (value === undefined || value === "") return undefined;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw badRequest(`${name} must be a non-negative number`);
  return number;
}

function publicProductQuery(query) {
  const filter = { status: "active", stock: { $gt: 0 } };
  if (query.category) filter.category = String(query.category).trim();
  if (query.brand) filter.brand = String(query.brand).trim();

  const minPrice = parseBoundedNumber(query.minPrice, "minPrice");
  const maxPrice = parseBoundedNumber(query.maxPrice, "maxPrice");
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw badRequest("minPrice cannot exceed maxPrice");
    }
  }
  const minRating = parseBoundedNumber(query.minRating, "minRating");
  if (minRating !== undefined) {
    if (minRating > 5) throw badRequest("minRating cannot exceed 5");
    filter.rating = { $gte: minRating };
  }
  if (query.q) {
    const term = String(query.q).trim().slice(0, 100);
    if (term) filter.$text = { $search: term };
  }
  return filter;
}

exports.listProducts = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(PAGE_SIZE_MAX, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const filter = publicProductQuery(req.query);
  const approvedMerchantIds = await Merchant.find({ status: "approved" }).distinct("_id");
  filter.merchantId = { $in: approvedMerchantIds };

  const sorts = {
    featured: { rating: -1, reviewCount: -1, createdAt: -1 },
    "price-low": { price: 1, _id: 1 },
    "price-high": { price: -1, _id: 1 },
    rating: { rating: -1, reviewCount: -1 },
    newest: { createdAt: -1 },
  };
  const sort = sorts[String(req.query.sort || "featured")];
  if (!sort) throw badRequest("Unsupported sort option");
  const [products, total] = await Promise.all([
    Product.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  return res.json({ success: true, products, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

exports.getProduct = async (req, res) => {
  const product = await Product.findOne({
    slug: req.params.slug,
    status: "active",
    stock: { $gt: 0 },
  }).populate({ path: "merchantId", match: { status: "approved" }, select: "storeName slug logoUrl city rating" }).lean();
  if (!product || !product.merchantId) return res.status(404).json({ success: false, message: "Product not found" });
  return res.json({ success: true, product });
};

exports.getProductReviews = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: "Product not found" });
  const product = await Product.findOne({ _id: req.params.id, status: "active" })
    .populate({ path: "merchantId", match: { status: "approved" }, select: "_id" })
    .select("_id merchantId");
  if (!product || !product.merchantId) return res.status(404).json({ success: false, message: "Product not found" });
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
  const [reviews, total] = await Promise.all([
    Review.find({ productId: product._id }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Review.countDocuments({ productId: product._id }),
  ]);
  return res.json({ success: true, reviews, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

exports.getCategories = async (_req, res) => {
  const approvedMerchantIds = await Merchant.find({ status: "approved" }).distinct("_id");
  const categories = await Product.distinct("category", {
    merchantId: { $in: approvedMerchantIds },
    status: "active",
    stock: { $gt: 0 },
  });
  return res.json({ success: true, categories: categories.sort((a, b) => a.localeCompare(b)) });
};

exports.getStore = async (req, res) => {
  const merchant = await Merchant.findOne({ slug: req.params.slug, status: "approved" })
    .select("storeName slug logoUrl description city rating")
    .lean();
  if (!merchant) return res.status(404).json({ success: false, message: "Store not found" });
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(PAGE_SIZE_MAX, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const filter = { merchantId: merchant._id, status: "active", stock: { $gt: 0 } };
  const [products, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  return res.json({ success: true, merchant, products, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};
