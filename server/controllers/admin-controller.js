const User = require("../models/User");
const Customer = require("../models/Customer");
const Order = require("../models/Order");
const Score = require("../models/Score");
const InstallmentPlan = require("../models/InstallmentPlan");
const { emailPattern } = require("../lib/identity");
const Merchant = require("../models/Merchant");
const Product = require("../models/Product");
const AuditLog = require("../models/AuditLog");
const PaymentIntent = require("../models/PaymentIntent");
const SuspiciousActivity = require("../models/SuspiciousActivity");
const AdminSettings = require("../models/AdminSettings");
const Coupon = require("../models/Coupon");
const { CREDIT_TIERS } = require("../config/creditTiers");

async function findCustomerForUser(user) {
  const linked = await Customer.findOne({ userId: user._id }).lean();
  if (linked) return linked;
  const byEmail = await Customer.findOne({ email: emailPattern(user.email) }).lean();
  return byEmail?.userId && String(byEmail.userId) !== String(user._id)
    ? null
    : byEmail;
}

// list platform users (customers)
async function listUsers(req, res) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
    const filter = { role: "customer" };
    if (req.query.status === "active") filter.isActive = { $ne: false };
    if (req.query.status === "suspended") filter.isActive = false;
    if (req.query.q) {
      const escaped = String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [{ name: { $regex: escaped, $options: "i" } }, { email: { $regex: escaped, $options: "i" } }];
    }
    const [users, total] = await Promise.all([
      User.find(filter).lean().limit(limit).skip((page - 1) * limit).sort({ createdAt: -1 }),
      User.countDocuments(filter),
    ]);

    const results = [];
    for (const u of users) {
      const customer = await findCustomerForUser(u);
      const customerId = customer?._id;
      const lastScore = customerId
        ? await Score.findOne({ customerId })
        .sort({ createdAt: -1 })
        .lean()
        : null;
      const plans = customerId
        ? await InstallmentPlan.find({ customerId }).lean()
        : [];
      results.push({
        id: u._id,
        name: u.name,
        email: u.email,
        createdAt: u.createdAt,
        isActive: u.isActive !== false,
        suspensionReason: u.suspensionReason || "",
        customerId: customerId ?? null,
        lastScore: lastScore?.score ?? null,
        lastScoreAt: lastScore?.createdAt ?? null,
        activePlans: plans.filter((p) => p.status === "active").length,
      });
    }

    res.json({ success: true, users: results, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (err) {
    const logger = require('../middleware/logger');
    logger.error({ err }, 'admin listUsers error');
    res.status(500).json({ message: "failed" });
  }
}

// get full user detail including orders, score history, installments
async function getUserDetail(req, res) {
  try {
    const { userId } = req.params;
    const u = await User.findById(userId).select("-passwordHash").lean();
    if (!u) return res.status(404).json({ message: "not found" });

    const customer = await findCustomerForUser(u);
    const customerId = customer?._id;
    const orders = customerId
      ? await Order.find({ customerId })
      .sort({ createdAt: -1 })
      .lean()
      : [];
    const scores = customerId
      ? await Score.find({ customerId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      : [];
    const plans = customerId
      ? await InstallmentPlan.find({ customerId }).lean()
      : [];

    res.json({ success: true, user: u, customer, orders, scores, plans });
  } catch (err) {
    const logger = require('../middleware/logger');
    logger.error({ err }, 'admin getUserDetail error');
    res.status(500).json({ message: "failed" });
  }
}

module.exports = { listUsers, getUserDetail };

module.exports.listMerchants = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = {};
  if (["pending", "approved", "suspended", "rejected"].includes(req.query.status)) filter.status = req.query.status;
  const [merchants, total] = await Promise.all([
    Merchant.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Merchant.countDocuments(filter),
  ]);
  const results = await Promise.all(merchants.map(async (merchant) => ({
    ...merchant,
    productCount: await Product.countDocuments({ merchantId: merchant._id }),
  })));
  return res.json({ success: true, merchants: results, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

module.exports.reviewMerchant = async (req, res) => {
  const { action, note = "" } = req.body;
  const merchant = await Merchant.findById(req.params.merchantId);
  if (!merchant) return res.status(404).json({ success: false, message: "Merchant not found" });
  if (!["approve", "suspend", "reject"].includes(action)) {
    return res.status(400).json({ success: false, message: "Invalid merchant review action" });
  }
  const reviewNote = String(note).trim();
  if (["suspend", "reject"].includes(action) && reviewNote.length < 3) {
    return res.status(400).json({ success: false, message: "Add a reason before suspending or rejecting a merchant" });
  }
  if (action === "approve" && merchant.status === "suspended") {
    return res.status(409).json({ success: false, message: "A suspended store must be reviewed before it can be approved" });
  }

  merchant.status = action === "approve" ? "approved" : action === "reject" ? "rejected" : "suspended";
  merchant.reviewNote = reviewNote;
  merchant.reviewedBy = req.user.userId;
  merchant.reviewedAt = new Date();
  await merchant.save();
  await AuditLog.create({
    actorId: req.user.userId,
    actorRole: "admin",
    action: `merchant.${action}`,
    resourceType: "merchant",
    resourceId: String(merchant._id),
    details: { note: reviewNote, resultingStatus: merchant.status },
  });
  return res.json({
    success: true,
    merchant: { id: merchant._id, storeName: merchant.storeName, slug: merchant.slug, status: merchant.status, reviewNote: merchant.reviewNote },
  });
};


async function writeAudit(req, action, resourceType, resourceId, details = {}) {
  await AuditLog.create({ actorId: req.user.userId, actorRole: "admin", action, resourceType, resourceId: String(resourceId), details });
}

async function overview(req, res) {
  const now = new Date();
  const since = new Date(now);
  since.setDate(since.getDate() - 6);
  since.setHours(0, 0, 0, 0);
  const [customers, activeUsers, merchantCount, pendingMerchants, orderStats, overduePlans, dailyOrders, dailyUsers, orders] = await Promise.all([
    User.countDocuments({ role: "customer" }),
    User.countDocuments({ role: "customer", isActive: { $ne: false } }),
    Merchant.countDocuments({ status: "approved" }),
    Merchant.countDocuments({ status: "pending" }),
    Order.aggregate([{ $group: { _id: null, gmv: { $sum: { $cond: [{ $in: ["$status", ["paid", "placed", "accepted", "packed", "shipped", "out_for_delivery", "delivered", "installment_pending", "installment_partial", "installment_completed", "pay_later_pending", "pay_later_completed"]] }, { $ifNull: ["$total", "$amount"] }, 0] } }, exposure: { $sum: { $add: [{ $ifNull: ["$creditSnapshot.reservedCredit", 0] }, { $ifNull: ["$creditSnapshot.creditOutstanding", 0] }] } } } }]),
    InstallmentPlan.countDocuments({ $or: [{ dueDate: { $lt: now }, status: { $in: ["active", "partial", "pending"] } }, { "schedule.dueDate": { $lt: now }, "schedule.status": "pending" }] }),
    Order.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, amount: { $sum: "$amount" }, count: { $sum: 1 } } }]),
    User.aggregate([{ $match: { role: "customer", createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, count: { $sum: 1 } } }]),
    Order.find().select("creditSnapshot").lean(),
  ]);
  const dailyOrderMap = new Map(dailyOrders.map((entry) => [entry._id, entry]));
  const dailyUserMap = new Map(dailyUsers.map((entry) => [entry._id, entry.count]));
  const labels = [];
  const gmv = [];
  const orderCounts = [];
  const userCounts = [];
  for (let day = new Date(since); day <= now; day.setDate(day.getDate() + 1)) {
    const key = day.toISOString().slice(0, 10);
    const entry = dailyOrderMap.get(key);
    labels.push(key);
    gmv.push(entry?.amount || 0);
    orderCounts.push(entry?.count || 0);
    userCounts.push(dailyUserMap.get(key) || 0);
  }
  const merchants = await Merchant.countDocuments({});
  const scoredProfiles = await Score.distinct("customerId");
  res.json({ success: true, overview: {
    gmv: orderStats[0]?.gmv || 0, users: customers, activeUsers, merchants, approvedMerchants: merchantCount,
    pendingApplications: pendingMerchants, exposure: orderStats[0]?.exposure || 0, overduePlans,
    scoredUsers: scoredProfiles.length, orders: await Order.countDocuments({}),
    charts: { labels, gmv, orders: orderCounts, users: userCounts },
  } });
}

async function updateUserStatus(req, res) {
  const { action, reason = "" } = req.body;
  const user = await User.findOne({ _id: req.params.userId, role: "customer" });
  if (!user) return res.status(404).json({ success: false, message: "Customer not found" });
  if (user._id.equals(req.user.userId)) return res.status(409).json({ success: false, message: "Administrators cannot suspend their own account" });
  user.isActive = action === "reactivate";
  user.suspendedAt = user.isActive ? null : new Date();
  user.suspensionReason = user.isActive ? "" : reason.trim();
  await user.save();
  await writeAudit(req, `user.${action}`, "user", user._id, { reason: user.suspensionReason });
  res.json({ success: true, user: { id: user._id, isActive: user.isActive, suspensionReason: user.suspensionReason } });
}

async function listOrders(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) {
    const escaped = String(req.query.q).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [{ orderNumber: { $regex: escaped, $options: "i" } }, { status: { $regex: escaped, $options: "i" } }];
    if (/^[a-f\d]{24}$/i.test(req.query.q)) filter.$or.push({ _id: req.query.q });
  }
  const [orders, total] = await Promise.all([
    Order.find(filter).populate("customerId", "name email").populate("merchantId", "storeName name slug").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  res.json({ success: true, orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

async function cancelOrder(req, res) {
  const order = await Order.findById(req.params.orderId);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  if (["cancelled", "returned", "chargeback", "delivered"].includes(order.status)) {
    return res.status(409).json({ success: false, message: `Order in ${order.status} status cannot be cancelled` });
  }
  const note = req.body.note.trim();
  const previousStatus = order.status;
  order.status = "cancelled";
  order.statusHistory.push({ status: "cancelled", at: new Date(), by: String(req.user.userId), note: `Admin cancellation: ${note}` });
  order.rejectionReason = note;
  await order.save();
  await writeAudit(req, "order.cancel", "order", order._id, { previousStatus, note });
  res.json({ success: true, order });
}

async function detectActivities() {
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const candidates = [];
  const failed = await PaymentIntent.aggregate([{ $match: { status: "failed", createdAt: { $gte: since } } }, { $group: { _id: "$customerId", count: { $sum: 1 } } }, { $match: { count: { $gt: 3 } } }]);
  for (const row of failed) candidates.push({ customerId: row._id, type: "failed_payment", fingerprint: `failed_payment:${row._id}:${day}`, details: { failedPayments24h: row.count } });
  const returnSince = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const returns = await Order.aggregate([{ $match: { returnStatus: { $in: ["requested", "approved"] }, returnRequestedAt: { $gte: returnSince } } }, { $group: { _id: "$customerId", count: { $sum: 1 } } }, { $match: { count: { $gte: 3 } } }]);
  for (const row of returns) candidates.push({ customerId: row._id, type: "high_returns", fingerprint: `high_returns:${row._id}:${day}`, details: { returns7d: row.count } });
  const burstSince = new Date(now.getTime() - 10 * 60 * 1000);
  const bursts = await Order.aggregate([{ $match: { createdAt: { $gte: burstSince } } }, { $group: { _id: "$customerId", count: { $sum: 1 } } }, { $match: { count: { $gte: 5 } } }]);
  for (const row of bursts) candidates.push({ customerId: row._id, type: "rapid_burst", fingerprint: `rapid_burst:${row._id}:${Math.floor(now.getTime() / 600000)}`, details: { orders10m: row.count } });
  const returnCustomers = await Customer.find({ returnRate: { $gte: 0.5 }, totalOrders: { $gte: 5 } }).select("_id returnRate totalOrders").lean();
  for (const customer of returnCustomers) candidates.push({ customerId: customer._id, type: "high_returns", fingerprint: `high_returns:${customer._id}:${day}`, details: { returnRate: customer.returnRate, totalOrders: customer.totalOrders } });
  const plans = await InstallmentPlan.find({ status: { $in: ["active", "partial", "pending"] } }).select("customerId dueDate schedule").lean();
  const lateCounts = new Map();
  for (const plan of plans) {
    const count = (plan.schedule || []).filter((item) => item.status === "pending" && item.dueDate && item.dueDate < now).length + (plan.dueDate && plan.dueDate < now ? 1 : 0);
    if (count) lateCounts.set(String(plan.customerId), (lateCounts.get(String(plan.customerId)) || 0) + count);
  }
  for (const [customerId, count] of lateCounts) if (count >= 2) candidates.push({ customerId, type: "repeat_late", fingerprint: `repeat_late:${customerId}:${day}`, details: { overduePayments: count } });
  for (const candidate of candidates) {
    await SuspiciousActivity.updateOne({ fingerprint: candidate.fingerprint }, { $setOnInsert: candidate }, { upsert: true });
  }
}

async function listRiskActivities(req, res) {
  await detectActivities();
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.type) filter.type = req.query.type;
  const activities = await SuspiciousActivity.find(filter).populate("customerId", "name email userId").sort({ createdAt: -1 }).limit(200).lean();
  res.json({ success: true, activities });
}

async function updateRiskActivity(req, res) {
  const activity = await SuspiciousActivity.findById(req.params.activityId);
  if (!activity) return res.status(404).json({ success: false, message: "Risk activity not found" });
  const { action, note = "" } = req.body;
  activity.status = action === "resolve" ? "resolved" : "escalated";
  if (action === "resolve") { activity.resolvedAt = new Date(); activity.resolvedBy = req.user.userId; }
  activity.details = { ...activity.details, adminNote: note.trim() };
  await activity.save();
  await writeAudit(req, `risk.${action}`, "suspicious_activity", activity._id, { type: activity.type, note: note.trim() });
  res.json({ success: true, activity });
}

async function listAuditLogs(req, res) {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 30));
  const filter = {};
  for (const key of ["action", "resourceType", "actorId"]) if (req.query[key]) filter[key] = req.query[key];
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
  }
  const [logs, total] = await Promise.all([AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(), AuditLog.countDocuments(filter)]);
  res.json({ success: true, logs, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

async function getSettings(req, res) {
  const settings = await AdminSettings.findOne({ key: "platform" }).lean();
  res.json({ success: true, settings: settings || { creditTiers: CREDIT_TIERS, fees: { payLaterRate: 0, installmentRate: 0, lateFeeRate: 0 } } });
}

async function updateSettings(req, res) {
  const settings = await AdminSettings.findOneAndUpdate({ key: "platform" }, { $set: { creditTiers: req.body.creditTiers, fees: req.body.fees, platformFeePercentage: req.body.platformFeePercentage, updatedBy: req.user.userId } }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
  await writeAudit(req, "settings.update", "admin_settings", settings._id, { creditTiers: settings.creditTiers, fees: settings.fees });
  res.json({ success: true, settings });
}

module.exports.overview = overview;
module.exports.updateUserStatus = updateUserStatus;
module.exports.listOrders = listOrders;
module.exports.cancelOrder = cancelOrder;
module.exports.listRiskActivities = listRiskActivities;
module.exports.updateRiskActivity = updateRiskActivity;
module.exports.listAuditLogs = listAuditLogs;
module.exports.getSettings = getSettings;
module.exports.updateSettings = updateSettings;

module.exports.listProducts = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 25));
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.q) filter.$text = { $search: String(req.query.q).trim().slice(0, 100) };
  const [products, total] = await Promise.all([
    Product.find(filter).populate("merchantId", "storeName status").sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Product.countDocuments(filter),
  ]);
  res.json({ success: true, products, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

module.exports.updateProduct = async (req, res) => {
  const allowed = ["title", "description", "category", "brand", "images", "price", "mrp", "stock", "sku", "tags", "status", "rating", "reviewCount"];
  const update = {};
  for (const key of allowed) if (req.body[key] !== undefined) update[key] = req.body[key];
  if (update.price !== undefined && (!Number.isFinite(Number(update.price)) || Number(update.price) < 0)) return res.status(400).json({ success: false, message: "Invalid price" });
  if (update.mrp !== undefined && (!Number.isFinite(Number(update.mrp)) || Number(update.mrp) < 0)) return res.status(400).json({ success: false, message: "Invalid MRP" });
  if (update.stock !== undefined && (!Number.isInteger(Number(update.stock)) || Number(update.stock) < 0)) return res.status(400).json({ success: false, message: "Invalid stock" });
  const product = await Product.findByIdAndUpdate(req.params.productId, { $set: update }, { new: true, runValidators: true });
  if (!product) return res.status(404).json({ success: false, message: "Product not found" });
  await writeAudit(req, "product.update", "product", product._id, { fields: Object.keys(update) });
  res.json({ success: true, product });
};

module.exports.deleteProduct = async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.productId, { $set: { status: "archived" } }, { new: true });
  if (!product) return res.status(404).json({ success: false, message: "Product not found" });
  await writeAudit(req, "product.archive", "product", product._id, {});
  res.json({ success: true, product });
};

module.exports.listCoupons = async (_req, res) => {
  res.json({ success: true, coupons: await Coupon.find().sort({ createdAt: -1 }).lean() });
};

module.exports.upsertCoupon = async (req, res) => {
  const payload = {
    code: String(req.body.code || "").trim().toUpperCase(),
    type: req.body.type,
    value: Number(req.body.value),
    minOrder: Number(req.body.minOrder || 0),
    expiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : undefined,
    usageLimit: req.body.usageLimit ? Number(req.body.usageLimit) : undefined,
    perUser: Number(req.body.perUser || 1),
    active: req.body.active !== false,
  };
  if (!payload.code || !["percent", "fixed"].includes(payload.type) || !Number.isFinite(payload.value)) return res.status(400).json({ success: false, message: "Invalid coupon" });
  if (payload.type === "percent" && payload.value > 100) return res.status(400).json({ success: false, message: "Percentage coupon cannot exceed 100" });
  const coupon = req.params.couponId
    ? await Coupon.findByIdAndUpdate(req.params.couponId, { $set: payload }, { new: true, runValidators: true })
    : await Coupon.create(payload);
  if (!coupon) return res.status(404).json({ success: false, message: "Coupon not found" });
  await writeAudit(req, req.params.couponId ? "coupon.update" : "coupon.create", "coupon", coupon._id, { code: coupon.code });
  res.json({ success: true, coupon });
};

module.exports.listReturns = async (req, res) => {
  const filter = { returnStatus: { $ne: "none" } };
  if (req.query.status) filter.returnStatus = req.query.status;
  const orders = await Order.find(filter).populate("customerId", "name email").populate("merchantId", "storeName").sort({ returnRequestedAt: -1, createdAt: -1 }).lean();
  res.json({ success: true, returns: orders });
};

module.exports.processReturn = async (req, res) => {
  const order = await Order.findById(req.params.orderId);
  if (!order) return res.status(404).json({ success: false, message: "Order not found" });
  const action = String(req.body.action || "");
  if (!["approve", "reject", "refund"].includes(action)) return res.status(400).json({ success: false, message: "Invalid return action" });
  if (action === "approve") {
    order.returnStatus = "approved";
    order.refundStatus = "pending";
  } else if (action === "reject") {
    order.returnStatus = "rejected";
    order.refundStatus = "rejected";
  } else {
    if (order.returnStatus !== "approved") return res.status(409).json({ success: false, message: "Return must be approved before refund" });
    order.refundStatus = "refunded";
    order.status = "returned";
  }
  order.statusHistory.push({ status: order.status, at: new Date(), by: req.user.userId, note: `Admin ${action} return` });
  await order.save();
  await writeAudit(req, `return.${action}`, "order", order._id, { refundStatus: order.refundStatus, returnStatus: order.returnStatus });
  res.json({ success: true, order });
};

module.exports.transactions = async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
  }
  const intents = await PaymentIntent.find(filter).populate("customerId", "name email").sort({ createdAt: -1 }).limit(500).lean();
  res.json({ success: true, transactions: intents });
};
