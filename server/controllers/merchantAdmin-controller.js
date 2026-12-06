// controllers/merchantAdminController.js
const Customer = require("../models/Customer");
const Order = require("../models/Order");
const Score = require("../models/Score");
const InstallmentPlan = require("../models/InstallmentPlan");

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
      results.push({
        id: customer._id,
        _id: customer._id,
        name: maskName(customer.name),
        email: maskEmail(customer.email),
        lastScore: lastScore?.score ?? null,
        lastScoreAt: lastScore?.createdAt ?? null,
        activePlans: plans.filter((p) => p.status === "active").length,
      });
    }
    res.json({ success: true, customers: results });
  } catch (err) {
    logger.error({ err }, 'listCustomers error');
    res.status(500).json({ message: "failed" });
  }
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

module.exports = { setThreshold, listCustomers, getCustomerSummary };
