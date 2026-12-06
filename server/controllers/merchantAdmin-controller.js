// controllers/merchantAdminController.js
const Customer = require("../models/Customer");
const Order = require("../models/Order");
const Score = require("../models/Score");
const InstallmentPlan = require("../models/InstallmentPlan");
const Merchant = require("../models/Merchant");
const MerchantAction = require("../models/MerchantAction");
const ScoringEvent = require("../models/ScoringEvent");
const AuditLog = require("../models/AuditLog");
const MerchantCustomerProfile = require("../models/MerchantCustomerProfile");
const AdminSettings = require("../models/AdminSettings");
const mongoose = require("mongoose");
const { evaluate } = require("../lib/creditDecision");
const { creditLimitForScore } = require("../config/creditTiers");

const logger = require("../middleware/logger");
// mask helper
function maskEmail(email) {
  if (!email) return "";
  const parts = email.split("@");
  const name = parts[0];
  const maskedName =
    name.length <= 2
      ? name[0] + "*"
      : name[0] + "*".repeat(Math.min(3, name.length - 1)) + name.slice(-1);
  return `${maskedName}@${parts[1] || "hidden"}`;
}
function maskName(n) {
  if (!n) return "";
  const parts = n.split(" ");
  return parts
    .map((p) =>
      p.length <= 2
        ? p[0] + "*"
        : p[0] + "*".repeat(Math.min(2, p.length - 1)) + p.slice(-1)
    )
    .join(" ");
}

// POST /api/merchant/threshold
async function setThreshold(req, res) {
  try {
    const { threshold } = req.body;
    if (!Number.isInteger(threshold) || threshold < 0 || threshold > 100)
      return res.status(400).json({ message: "threshold must be an integer from 0 to 100" });
    const Merchant = require("../models/Merchant");
    const merchant = await Merchant.findById(req.user.merchantId);
    if (!merchant) return res.status(404).json({ message: "Merchant not found" });
    merchant.payLaterThreshold = threshold;
    await merchant.save();
    return res.json({
      success: true,
      merchant: { id: merchant._id, payLaterThreshold: merchant.payLaterThreshold },
    });
  } catch (err) {
    logger.error({ err }, 'setThreshold error');
    return res.status(500).json({ message: "failed" });
  }
}

// GET /api/merchant/customers
async function listCustomers(req, res) {
  try {
    const customerIds = await Order.distinct("customerId", {
      merchantId: String(req.user.merchantId),
    });
    const customers = await Customer.find({ _id: { $in: customerIds } })
      .lean()
      .limit(200)
      .sort({ createdAt: -1 });
    const results = [];
    for (const customer of customers) {
      const lastScore = await Score.findOne({ customerId: customer._id })
        .sort({ createdAt: -1 })
        .lean();
      const plans = await InstallmentPlan.find({ customerId: customer._id }).lean();
      const merchantOrders = await Order.find({ customerId: customer._id, merchantId: req.user.merchantId }).select("amount status").lean();
      const profile = await MerchantCustomerProfile.findOne({ merchantId: req.user.merchantId, customerId: customer._id }).lean();
      const scoreValue = lastScore?.score ?? customer.lastScore ?? null;
      results.push({
        id: customer._id,
        _id: customer._id,
        name: maskName(customer.name),
        email: maskEmail(customer.email),
        lastScore: lastScore?.score ?? null,
        lastScoreAt: lastScore?.createdAt ?? null,
        activePlans: plans.filter((p) => p.status === "active").length,
        orderCount: merchantOrders.length,
        lifetimeValue: merchantOrders.reduce((total, order) => total + (order.amount || 0), 0),
        tag: profile?.tag ?? (scoreValue >= 80 ? "Trusted" : "Watch"),
        notes: profile?.notes ?? "",
        blocked: profile?.blocked ?? false,
      });
    }
    res.json({ success: true, customers: results });
  } catch (err) {
    logger.error({ err }, 'listCustomers error');
    res.status(500).json({ message: "failed" });
  }
}

async function updateCustomerProfile(req, res) {
  const merchantId = req.user.merchantId;
  const { customerId } = req.params;
  if (!(await Order.exists({ merchantId, customerId }))) return res.status(404).json({ message: "Customer not found for this store" });
  const profile = await MerchantCustomerProfile.findOneAndUpdate(
    { merchantId, customerId },
    { $set: req.body },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  await AuditLog.create({
    actorId: req.user.userId,
    actorRole: "merchant",
    action: "merchant.customer.profile",
    resourceType: "customer",
    resourceId: String(customerId),
    details: { profile: { tag: profile.tag, blocked: profile.blocked, notes: profile.notes } },
  });
  return res.json({ success: true, profile });
}

// GET /api/merchant/customers/:customerId
async function getCustomerSummary(req, res) {
  try {
    const { customerId } = req.params;
    const merchantOrders = await Order.exists({
      customerId,
      merchantId: String(req.user.merchantId),
    });
    if (!merchantOrders) return res.status(404).json({ message: "not found" });
    const customer = await Customer.findById(customerId).lean();
    if (!customer) return res.status(404).json({ message: "not found" });

    const lastScore = await Score.findOne({ customerId })
      .sort({ createdAt: -1 })
      .lean();
    const plans = await InstallmentPlan.find({ customerId }).lean();
    // mask sensitive user data
    const safe = {
      id: customer._id,
      _id: customer._id,
      name: maskName(customer.name),
      email: maskEmail(customer.email),
      lastScore: lastScore?.score ?? null,
      lastScoreAt: lastScore?.createdAt ?? null,
      plans: plans.map((p) => ({
        id: p._id,
        type: p.type,
        status: p.status,
        totalAmount: p.totalAmount,
        dueDate: p.dueDate,
      })),
    };
    return res.json({ success: true, customer: safe });
  } catch (err) {
    logger.error({ err }, 'getCustomerSummary error');
    res.status(500).json({ message: "failed" });
  }
}

async function getPolicy(req, res) {
  const merchant = await Merchant.findById(req.user.merchantId).select(
    "minScorePayLater minScoreInstallment autoAcceptAboveScore requireDepositBelowScore maxOrderValueForBNPL payLaterEnabled installmentEnabled"
  ).lean();
  if (!merchant) return res.status(404).json({ message: "Merchant not found" });
  return res.json({ success: true, policy: merchant });
}

async function updatePolicy(req, res) {
  const merchant = await Merchant.findById(req.user.merchantId);
  if (!merchant) return res.status(404).json({ message: "Merchant not found" });
  const before = {
    minScorePayLater: merchant.minScorePayLater,
    minScoreInstallment: merchant.minScoreInstallment,
    autoAcceptAboveScore: merchant.autoAcceptAboveScore,
    requireDepositBelowScore: merchant.requireDepositBelowScore,
    maxOrderValueForBNPL: merchant.maxOrderValueForBNPL,
    payLaterEnabled: merchant.payLaterEnabled,
    installmentEnabled: merchant.installmentEnabled,
  };
  Object.assign(merchant, req.body);
  await merchant.save();
  await AuditLog.create({
    actorId: req.user.userId,
    actorRole: "merchant",
    action: "merchant.policy.update",
    resourceType: "merchant",
    resourceId: String(merchant._id),
    details: { before, after: req.body },
  });
  return res.json({ success: true, policy: merchant });
}

async function policyRates(orders, customersById, policy) {
  const totals = { auto_approve: 0, manual_review: 0, deposit_required: 0, decline: 0 };
  for (const order of orders) {
    const customer = customersById.get(String(order.customerId)) || {};
    const score = order.creditSnapshot?.score ?? customer.lastScore ?? 50;
    const decision = evaluate({
      customer: {
        returnRate: customer.returnRate,
        recentLatePayment: Boolean(await InstallmentPlan.exists({
          customerId: order.customerId,
          status: { $in: ["pending", "active", "partial"] },
          dueDate: { $lt: new Date(), $gte: new Date(Date.now() - 90 * 86400000) },
        })),
      },
      score,
      merchantPolicy: policy,
      cart: { items: order.items || [], shipping: order.shipping || 0, discount: order.metadata?.couponDiscount || 0 },
      paymentOption: order.paymentOption,
      creditLimit: customer.availableCredit ?? customer.creditLimit ?? order.creditSnapshot?.creditLimit ?? creditLimitForScore(score),
    });
    totals[decision.decision] += 1;
  }
  const count = orders.length || 1;
  const badOutcomes = orders.filter((order) => ["failed", "chargeback"].includes(order.status)).length;
  return {
    total: orders.length,
    autoApprovalRate: totals.auto_approve / count,
    manualReviewRate: totals.manual_review / count,
    depositRequiredRate: totals.deposit_required / count,
    declineRate: totals.decline / count,
    estimatedDefaultRisk: badOutcomes / count,
    decisions: totals,
  };
}

async function simulatePolicy(req, res) {
  const merchant = await Merchant.findById(req.user.merchantId);
  if (!merchant) return res.status(404).json({ message: "Merchant not found" });
  const orders = await Order.find({ merchantId: merchant._id }).sort({ createdAt: -1 }).limit(100).lean();
  const customerIds = [...new Set(orders.map((order) => String(order.customerId)))];
  const customers = await Customer.find({ _id: { $in: customerIds } }).lean();
  const customersById = new Map(customers.map((customer) => [String(customer._id), customer]));
  const currentPolicy = {
    minScorePayLater: merchant.minScorePayLater,
    minScoreInstallment: merchant.minScoreInstallment,
    autoAcceptAboveScore: merchant.autoAcceptAboveScore,
    requireDepositBelowScore: merchant.requireDepositBelowScore,
    maxOrderValueForBNPL: merchant.maxOrderValueForBNPL,
    payLaterEnabled: merchant.payLaterEnabled,
    installmentEnabled: merchant.installmentEnabled,
  };
  const proposedPolicy = { ...currentPolicy, ...req.body };
  const [before, after] = await Promise.all([
    policyRates(orders, customersById, currentPolicy),
    policyRates(orders, customersById, proposedPolicy),
  ]);
  await AuditLog.create({
    actorId: req.user.userId,
    actorRole: "merchant",
    action: "merchant.policy.simulate",
    resourceType: "merchant",
    resourceId: String(merchant._id),
    details: { proposedPolicy, sampleSize: orders.length },
  });
  return res.json({ success: true, before, after });
}

async function getPayouts(req, res) {
  const merchantId = req.user.merchantId;
  const settings = await AdminSettings.findOne({ key: "platform" }).lean();
  const feePercent = Number(settings?.platformFeePercentage ?? process.env.PLATFORM_FEE_PERCENTAGE ?? 2);
  const orders = await Order.find({ merchantId, status: { $in: ["delivered", "returned"] }, paymentStatus: { $ne: "failed" } })
    .sort({ deliveredAt: -1, updatedAt: -1 })
    .lean();
  const payouts = orders.map((order) => {
    const gross = Number(order.total ?? order.amount ?? 0);
    const fee = Math.round((gross * feePercent / 100 + Number.EPSILON) * 100) / 100;
    return { orderId: order._id, orderNumber: order.orderNumber, settledAt: order.updatedAt, gross, platformFee: fee, net: Math.max(0, gross - fee), status: order.status, refundStatus: order.refundStatus || "none" };
  });
  res.json({ success: true, payouts, summary: { gross: payouts.reduce((sum, item) => sum + item.gross, 0), fees: payouts.reduce((sum, item) => sum + item.platformFee, 0), net: payouts.reduce((sum, item) => sum + item.net, 0), feePercent } });
}

async function exportPayouts(req, res) {
  const data = await getPayoutsData(req.user.merchantId);
  const rows = [["orderNumber","settledAt","status","refundStatus","gross","platformFee","net"], ...data.payouts.map((p) => [p.orderNumber || p.orderId, p.settledAt ? new Date(p.settledAt).toISOString() : "", p.status, p.refundStatus, p.gross, p.platformFee, p.net])];
  res.type("text/csv").send(rows.map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join("\n"));
}

async function getPayoutsData(merchantId) {
  const settings = await AdminSettings.findOne({ key: "platform" }).lean();
  const feePercent = Number(settings?.platformFeePercentage ?? process.env.PLATFORM_FEE_PERCENTAGE ?? 2);
  const orders = await Order.find({ merchantId, status: { $in: ["delivered", "returned"] }, paymentStatus: { $ne: "failed" } }).sort({ updatedAt: -1 }).lean();
  const payouts = orders.map((order) => {
    const gross = Number(order.total ?? order.amount ?? 0);
    const fee = Math.round((gross * feePercent / 100 + Number.EPSILON) * 100) / 100;
    return { orderId: order._id, orderNumber: order.orderNumber, settledAt: order.updatedAt, gross, platformFee: fee, net: Math.max(0, gross - fee), status: order.status, refundStatus: order.refundStatus || "none" };
  });
  return { payouts, summary: { gross: payouts.reduce((sum, item) => sum + item.gross, 0), fees: payouts.reduce((sum, item) => sum + item.platformFee, 0), net: payouts.reduce((sum, item) => sum + item.net, 0), feePercent } };
}

async function getAnalytics(req, res) {
  const merchantId = req.user.merchantId;
  const range = String(req.query.range || "30d");
  const days = range.endsWith("d") ? Math.max(1, Number(range.slice(0, -1)) || 30) : 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const match = { merchantId: new mongoose.Types.ObjectId(String(merchantId)), createdAt: { $gte: since } };
  const [revenueByDay, byStatus, paymentSplit, topProducts] = await Promise.all([
    Order.aggregate([{ $match: match }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, revenue: { $sum: { $ifNull: ["$total", "$amount"] } }, orders: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Order.aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
    Order.aggregate([{ $match: match }, { $group: { _id: "$paymentOption", count: { $sum: 1 }, revenue: { $sum: { $ifNull: ["$total", "$amount"] } } } }, { $sort: { count: -1 } }]),
    Order.aggregate([{ $match: match }, { $unwind: "$items" }, { $group: { _id: { $ifNull: ["$items.productId", "$items.sku"] }, name: { $first: { $ifNull: ["$items.name", "$items.title"] } }, quantity: { $sum: "$items.qty" }, revenue: { $sum: { $multiply: ["$items.qty", "$items.price"] } } } }, { $sort: { revenue: -1 } }, { $limit: 5 }]),
  ]);
  res.json({ success: true, analytics: { range, revenueByDay, byStatus, paymentSplit, topProducts } });
}

module.exports = { setThreshold, listCustomers, getCustomerSummary, updateCustomerProfile, getPolicy, updatePolicy, simulatePolicy, getPayouts, exportPayouts, getAnalytics };
