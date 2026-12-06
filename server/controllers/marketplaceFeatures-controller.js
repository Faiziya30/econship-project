const mongoose = require("mongoose");
const Product = require("../models/Product");
const Merchant = require("../models/Merchant");
const Order = require("../models/Order");
const Review = require("../models/Review");
const Wishlist = require("../models/Wishlist");
const StockAlert = require("../models/StockAlert");
const SearchQuery = require("../models/SearchQuery");
const Notification = require("../models/Notification");
const PDFDocument = require("pdfkit");

function fail(message, status = 400) { const error = new Error(message); error.status = status; return error; }
function id(value) { if (!mongoose.isValidObjectId(value)) throw fail("Invalid identifier"); return new mongoose.Types.ObjectId(value); }
function escapePdf(value) { return String(value ?? "").replace(/[^\x20-\x7E]/g, "?").replace(/([\\()])/g, "\\$1"); }
function makePdf(lines) {
  const commands = ["BT", "/F1 12 Tf", "50 790 Td", ...lines.flatMap((line, i) => i ? ["0 -20 Td", `(${escapePdf(line)}) Tj`] : [`(${escapePdf(line)}) Tj`]), "ET"].join("\n");
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${Buffer.byteLength(commands)} >>\nstream\n${commands}\nendstream`];
  let pdf = "%PDF-1.4\n"; const offsets = [0];
  for (let i = 0; i < objects.length; i++) { offsets.push(Buffer.byteLength(pdf)); pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`; }
  const xref = Buffer.byteLength(pdf); pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  return Buffer.from(`${pdf}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
}
function distance(a, b) { const row = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let prev = row[0]; row[0] = i; for (let j = 1; j <= b.length; j++) { const temp = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = temp; } } return row[b.length]; }

exports.getInvoice = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, customerId: req.user.customerId }).populate("merchantId", "storeName").lean();
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  res.set({ "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="invoice-${String(order.orderNumber || order._id).replace(/[^a-zA-Z0-9_-]/g, "")}.pdf"` });
  const pdf = new PDFDocument({ margin: 50 });
  pdf.pipe(res);
  pdf.fontSize(20).fillColor("#16324f").text("TradeTrust Invoice", { align: "center" });
  pdf.moveDown(); pdf.fontSize(10).fillColor("#333");
  pdf.text(`Order: ${order.orderNumber || order._id}`);
  pdf.text(`Date: ${new Date(order.createdAt).toISOString().slice(0, 10)}`);
  pdf.text(`Merchant: ${order.merchantId?.storeName || "TradeTrust merchant"}`);
  pdf.moveDown(); pdf.fontSize(12).text("Items"); pdf.fontSize(10);
  for (const item of order.items || []) pdf.text(`${item.name || item.title} × ${item.qty} — ₹${Number(item.price || 0).toFixed(2)} each`);
  pdf.moveDown();
  pdf.text(`Subtotal: ₹${Number(order.subtotal ?? order.amount).toFixed(2)}`);
  pdf.text(`Shipping: ₹${Number(order.shipping || 0).toFixed(2)}`);
  pdf.text(`GST: ₹${Number(order.tax || 0).toFixed(2)}`);
  pdf.text(`Total: ₹${Number(order.total ?? order.amount).toFixed(2)}`);
  pdf.text(`Payment option: ${order.paymentOption}`);
  if (order.creditSnapshot?.reservedCredit) pdf.text(`Credit reserved: ₹${Number(order.creditSnapshot.reservedCredit).toFixed(2)}`);
  pdf.end();
};
exports.getTracking = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, customerId: req.user.customerId }).select("orderNumber status statusHistory trackingId estimatedDelivery createdAt updatedAt").lean();
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  return res.json({ success: true, tracking: order });
};
exports.getWishlist = async (req, res) => {
  const list = await Wishlist.findOne({ customerId: req.user.customerId }).populate("productIds").lean();
  return res.json({ success: true, products: list?.productIds || [] });
};
exports.addWishlist = async (req, res) => {
  const product = await Product.findById(id(req.body.productId)).select("_id status");
  if (!product || product.status !== "active") return res.status(404).json({ success: false, message: "Product not found" });
  const wishlist = await Wishlist.findOneAndUpdate({ customerId: req.user.customerId }, { $addToSet: { productIds: product._id } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  return res.status(201).json({ success: true, wishlist });
};
exports.removeWishlist = async (req, res) => {
  await Wishlist.findOneAndUpdate({ customerId: req.user.customerId }, { $pull: { productIds: id(req.params.productId) } });
  return res.json({ success: true });
};
exports.subscribeStock = async (req, res) => {
  const product = await Product.findById(id(req.params.productId)).select("_id merchantId status stock");
  if (!product || product.status !== "active" || !(await Merchant.exists({ _id: product.merchantId, status: "approved" }))) return res.status(404).json({ success: false, message: "Product not found" });
  if (product.stock > 0) return res.status(409).json({ success: false, message: "Product is already in stock" });
  const alert = await StockAlert.findOneAndUpdate({ customerId: req.user.customerId, productId: product._id }, { $set: { notifiedAt: null }, $setOnInsert: { customerId: req.user.customerId, productId: product._id } }, { upsert: true, new: true, setDefaultsOnInsert: true });
  return res.status(201).json({ success: true, alert });
};
exports.recordSearch = async (req, res) => {
  const query = String(req.body.query || "").trim().slice(0, 100);
  if (query.length < 2) throw fail("Search query must contain at least 2 characters");
  await SearchQuery.create({ customerId: req.user.customerId, query, normalized: query.toLowerCase() });
  return res.status(201).json({ success: true });
};
exports.recentSearches = async (req, res) => {
  const searches = await SearchQuery.find({ customerId: req.user.customerId }).sort({ createdAt: -1 }).limit(10).select("query createdAt").lean();
  const seen = new Set(); return res.json({ success: true, searches: searches.filter((item) => { const q = item.query.toLowerCase(); if (seen.has(q)) return false; seen.add(q); return true; }) });
};
exports.trendingSearches = async (_req, res) => {
  const searches = await SearchQuery.aggregate([{ $match: { createdAt: { $gte: new Date(Date.now() - 7 * 86400000) } } }, { $group: { _id: "$normalized", query: { $first: "$query" }, count: { $sum: 1 } } }, { $sort: { count: -1, query: 1 } }, { $limit: 10 }]);
  return res.json({ success: true, searches });
};
exports.suggestions = async (req, res) => {
  const term = String(req.query.q || "").trim().toLowerCase().slice(0, 50);
  if (term.length < 2) return res.json({ success: true, suggestions: [] });
  const approvedMerchantIds = await Merchant.find({ status: "approved" }).distinct("_id");
  const products = await Product.find({ status: "active", merchantId: { $in: approvedMerchantIds } }).select("title slug stock").limit(1500).lean();
  const suggestions = products.map((p) => ({ text: p.title, slug: p.slug, inStock: p.stock > 0, score: p.title.toLowerCase().includes(term) ? 0 : distance(term, p.title.toLowerCase().split(/\s+/).sort((a, b) => distance(term, a) - distance(term, b))[0]) }))
    .filter((p) => p.score <= Math.max(1, Math.floor(term.length / 4))).sort((a, b) => a.score - b.score || a.text.localeCompare(b.text)).slice(0, 8).map(({ text, slug, inStock }) => ({ text, slug, inStock }));
  return res.json({ success: true, suggestions });
};
exports.createReview = async (req, res) => {
  const productId = id(req.params.productId); const customerId = id(req.user.customerId);
  const { rating, title = "", body = "", photos = [] } = req.body;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || !Array.isArray(photos) || photos.length > 5 || photos.some((url) => typeof url !== "string" || url.length > 2048 || !/^https?:\/\//i.test(url))) throw fail("Provide a 1-5 rating and up to 5 HTTP photo URLs");
  const order = await Order.findOne({ customerId, status: "delivered", "items.productId": productId }).select("_id");
  if (!order) return res.status(403).json({ success: false, message: "A delivered purchase is required to review this product" });
  try {
    const review = await Review.create({ productId, customerId, orderId: order._id, rating, title, body, photos, verifiedPurchase: true });
    const reviews = await Review.find({ productId }).select("rating");
    await Product.updateOne({ _id: productId }, { $set: { reviewCount: reviews.length, rating: reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length } });
    return res.status(201).json({ success: true, review });
  } catch (error) { if (error.code === 11000) throw fail("You have already reviewed this product", 409); throw error; }
};
exports.helpfulReview = async (req, res) => {
  const review = await Review.findById(id(req.params.reviewId)); if (!review) return res.status(404).json({ success: false, message: "Review not found" });
  if (String(review.customerId) === String(req.user.customerId)) throw fail("You cannot vote on your own review", 400);
  review.helpfulCustomerIds = review.helpfulCustomerIds || [];
  const voter = String(req.user.customerId); const existing = review.helpfulCustomerIds.some((x) => String(x) === voter);
  review.helpfulCustomerIds = existing ? review.helpfulCustomerIds.filter((x) => String(x) !== voter) : [...review.helpfulCustomerIds, req.user.customerId];
  await review.save(); return res.json({ success: true, helpful: review.helpfulCustomerIds.length, voted: !existing });
};
exports.stockBackInStock = async (product, io) => {
  const alerts = await StockAlert.find({ productId: product._id, notifiedAt: null });
  for (const alert of alerts) {
    const notification = await Notification.create({ customerId: alert.customerId, title: "Back in stock", body: `${product.title} is available again.`, type: "system", metadata: { productId: String(product._id) } });
    const customer = await require("../models/Customer").findById(alert.customerId).select("userId");
    if (customer?.userId && io) io.to(`user:${customer.userId}`).emit("notification:new", notification.toObject());
  }
  if (alerts.length) await StockAlert.updateMany({ _id: { $in: alerts.map((a) => a._id) } }, { $set: { notifiedAt: new Date() } });
};
