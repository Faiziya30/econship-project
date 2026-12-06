const User = require("../models/User");
const Customer = require("../models/Customer");
const Order = require("../models/Order");
const Score = require("../models/Score");
const InstallmentPlan = require("../models/InstallmentPlan");
const { emailPattern } = require("../lib/identity");
const Merchant = require("../models/Merchant");
const Product = require("../models/Product");
const AuditLog = require("../models/AuditLog");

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
    const users = await User.find({ role: "customer" })
      .lean()
      .limit(500)
      .sort({ createdAt: -1 });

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
        customerId: customerId ?? null,
        lastScore: lastScore?.score ?? null,
        lastScoreAt: lastScore?.createdAt ?? null,
        activePlans: plans.filter((p) => p.status === "active").length,
      });
    }

    res.json({ success: true, users: results });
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
  if (["pending", "approved", "suspended"].includes(req.query.status)) filter.status = req.query.status;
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

  merchant.status = action === "approve" ? "approved" : "suspended";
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
