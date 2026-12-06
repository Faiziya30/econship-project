const Merchant = require("../models/Merchant");
const Product = require("../models/Product");
const AuditLog = require("../models/AuditLog");

function requestError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function getOwner(req) {
  const merchant = await Merchant.findOne({ userId: req.user.userId });
  if (!merchant) throw requestError("Merchant profile not found", 404);
  return merchant;
}

function slugify(value) {
  return value.trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function validateProductInput(body, partial = false) {
  const fields = ["title", "description", "category", "brand", "images", "price", "mrp", "stock", "sku", "tags", "specs", "status"];
  const values = {};
  for (const field of fields) if (body[field] !== undefined) values[field] = body[field];
  if (!partial && (!values.title || !values.description || !values.category || values.price === undefined || values.mrp === undefined)) {
    throw requestError("Title, description, category, price and MRP are required");
  }
  if (values.title !== undefined && (typeof values.title !== "string" || !values.title.trim())) throw requestError("Title must be a non-empty string");
  if (values.price !== undefined && (!Number.isFinite(values.price) || values.price < 0)) throw requestError("Price must be a non-negative number");
  if (values.mrp !== undefined && (!Number.isFinite(values.mrp) || values.mrp < 0)) throw requestError("MRP must be a non-negative number");
  if (values.stock !== undefined && (!Number.isInteger(values.stock) || values.stock < 0)) throw requestError("Stock must be a non-negative integer");
  if (values.status !== undefined && !["active", "draft", "archived"].includes(values.status)) throw requestError("Invalid product status");
  for (const field of ["images", "tags"]) {
    if (values[field] !== undefined && (!Array.isArray(values[field]) || values[field].some((item) => typeof item !== "string"))) {
      throw requestError(`${field} must be an array of strings`);
    }
  }
  if (values.specs !== undefined && (typeof values.specs !== "object" || values.specs === null || Array.isArray(values.specs))) {
    throw requestError("specs must be an object");
  }
  return values;
}

exports.listMine = async (req, res) => {
  const merchant = await getOwner(req);
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(48, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
  const filter = { merchantId: merchant._id };
  if (["active", "draft", "archived"].includes(req.query.status)) filter.status = req.query.status;
  const [products, total] = await Promise.all([
    Product.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  return res.json({ success: true, products, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

exports.create = async (req, res) => {
  const merchant = await getOwner(req);
  const values = validateProductInput(req.body);
  let slug = slugify(req.body.slug || values.title);
  if (!slug) throw requestError("Product title must include letters or numbers");
  const existing = await Product.exists({ slug });
  if (existing) slug = `${slug}-${Date.now().toString(36)}`;
  const product = await Product.create({ ...values, merchantId: merchant._id, slug });
  await AuditLog.create({
    actorId: req.user.userId,
    actorRole: "merchant",
    action: "product.created",
    resourceType: "product",
    resourceId: String(product._id),
    details: { title: product.title, status: product.status },
  });
  return res.status(201).json({ success: true, product });
};

exports.update = async (req, res) => {
  const merchant = await getOwner(req);
  const values = validateProductInput(req.body, true);
  if (req.body.slug !== undefined || values.title !== undefined) {
    const newSlug = slugify(req.body.slug || values.title);
    if (!newSlug) throw requestError("Product title must include letters or numbers");
    values.slug = newSlug;
  }
  const previous = values.stock === undefined ? null : await Product.findOne({ _id: req.params.id, merchantId: merchant._id }).select("stock").lean();
  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, merchantId: merchant._id },
    { $set: values },
    { new: true, runValidators: true }
  );
  if (!product) return res.status(404).json({ success: false, message: "Product not found" });
  if (previous && product.stock > previous.stock) await require("./marketplaceFeatures-controller").stockBackInStock(product, req.app.get("io"));
  await AuditLog.create({
    actorId: req.user.userId,
    actorRole: "merchant",
    action: "product.updated",
    resourceType: "product",
    resourceId: String(product._id),
    details: { changes: values },
  });
  return res.json({ success: true, product });
};

exports.remove = async (req, res) => {
  const merchant = await getOwner(req);
  const product = await Product.findOneAndDelete({ _id: req.params.id, merchantId: merchant._id });
  if (!product) return res.status(404).json({ success: false, message: "Product not found" });
  await AuditLog.create({
    actorId: req.user.userId,
    actorRole: "merchant",
    action: "product.deleted",
    resourceType: "product",
    resourceId: String(product._id),
    details: { title: product.title },
  });
  return res.json({ success: true, message: "Product deleted" });
};

exports.bulkStatus = async (req, res) => {
  const merchant = await getOwner(req);
  const { productIds, status } = req.body;
  if (!Array.isArray(productIds) || !productIds.length || productIds.length > 100 ||
      productIds.some((id) => typeof id !== "string") ||
      !["active", "draft", "archived"].includes(status)) {
    throw requestError("Provide 1–100 product IDs and a valid status");
  }
  const result = await Product.updateMany(
    { _id: { $in: productIds }, merchantId: merchant._id },
    { $set: { status } }
  );
  await AuditLog.create({
    actorId: req.user.userId,
    actorRole: "merchant",
    action: "product.bulk_status",
    resourceType: "product",
    resourceId: String(merchant._id),
    details: { productIds, status, modifiedCount: result.modifiedCount },
  });
  return res.json({ success: true, modifiedCount: result.modifiedCount });
};

exports.adjustStock = async (req, res) => {
  const merchant = await getOwner(req);
  const { adjustment } = req.body;
  if (!Number.isInteger(adjustment) || adjustment === 0) throw requestError("adjustment must be a non-zero integer");
  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, merchantId: merchant._id, ...(adjustment < 0 ? { stock: { $gte: Math.abs(adjustment) } } : {}) },
    { $inc: { stock: adjustment } },
    { new: true, runValidators: true }
  );
  if (!product) return res.status(404).json({ success: false, message: "Product not found or stock cannot be reduced below zero" });
  if (adjustment > 0) await require("./marketplaceFeatures-controller").stockBackInStock(product, req.app.get("io"));
  await AuditLog.create({
    actorId: req.user.userId,
    actorRole: "merchant",
    action: "product.stock_adjusted",
    resourceType: "product",
    resourceId: String(product._id),
    details: { adjustment, resultingStock: product.stock },
  });
  return res.json({ success: true, product });
};

exports.lowStock = async (req, res) => {
  const merchant = await getOwner(req);
  const threshold = Math.min(100, Math.max(0, Number.parseInt(req.query.threshold, 10) || 5));
  const products = await Product.find({ merchantId: merchant._id, status: { $ne: "archived" }, stock: { $lte: threshold } })
    .sort({ stock: 1, title: 1 }).limit(100).lean();
  return res.json({ success: true, products });
};
