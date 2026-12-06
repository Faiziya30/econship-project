// controllers/merchant-controller.js
const Customer = require("../models/Customer");
const Order = require("../models/Order");
const Score = require("../models/Score");
const InstallmentPlan = require("../models/InstallmentPlan");
const MerchantAction = require("../models/MerchantAction");
const ScoringEvent = require("../models/ScoringEvent");
const { updateScore } = require("../lib/scoringEngine");
const logger = require("../middleware/logger");

async function merchantHasCustomerOrder(merchantId, customerId) {
  return Boolean(await Order.exists({ merchantId, customerId }));
}

exports.getDashboard = async (req, res) => {
  try {
    const merchantId = req.params.merchantId; // allow string ids like "demo-store"
    logger.debug({ merchantId }, 'getDashboard: fetching data for merchant');

    // find distinct customerIds who ordered from this merchant
    const customerIds = await Order.distinct("customerId", { merchantId });
    logger.debug({ count: customerIds.length }, 'getDashboard: found customerIds');

    const customers = await Customer.find({ _id: { $in: customerIds } }).lean();
    logger.debug({ customers: customers.length }, 'getDashboard: fetched customer docs');

    let low = 0,
      medium = 0,
      high = 0;
    let scoreSum = 0;
    let paymentSuccessSum = 0;

    for (const c of customers) {
      const lastScore = await Score.findOne({ customerId: c._id })
        .sort({ createdAt: -1 })
        .lean();
      const value = lastScore?.score ?? c.lastScore ?? 50;
      scoreSum += value;
      paymentSuccessSum += c.paymentSuccessRate ?? 1; // Default to 1 if missing

      if (value >= 80) high++;
      else if (value >= 50) medium++;
      else low++;
    }

    const result = {
      totalCustomers: customers.length,
      avgScore: customers.length ? Math.round(scoreSum / customers.length) : 0,
      onTimeRate: customers.length ? (paymentSuccessSum / customers.length) : 0,
      buckets: {
        lowRisk: low,
        mediumRisk: medium,
        highRisk: high,
      },
    };
    logger.debug({ result }, 'getDashboard: returning result');
    res.json(result);
  } catch (err) {
    logger.error({ err }, 'Dashboard error');
    res.status(500).json({ message: "Dashboard load failed" });
  }
};

exports.getCustomers = async (req, res) => {
  try {
    const merchantId = req.params.merchantId;
    const skip = Math.max(0, parseInt(req.query.skip || "0", 10));
    const limit = Math.min(100, parseInt(req.query.limit || "50", 10));

    logger.debug({ merchantId, skip, limit }, 'getCustomers parameters');

    const customerIds = await Order.distinct("customerId", { merchantId });
    logger.debug({ count: customerIds.length }, 'getCustomers: found customer IDs');

    const customers = await Customer.find({ _id: { $in: customerIds } })
      .skip(skip)
      .limit(limit)
      .lean();

    logger.debug({ fetched: customers.length }, 'getCustomers: fetched customers');

    const enriched = [];
    for (const c of customers) {
      const score = await Score.findOne({ customerId: c._id })
        .sort({ createdAt: -1 })
        .lean();
      enriched.push({
        ...c,
        lastScore: score?.score ?? c.lastScore ?? 50,
        lastLevel: score?.level ?? "Medium",
      });
    }

    logger.debug({ enriched: enriched.length }, 'getCustomers: returning enriched');
    res.json({ customers: enriched });
  } catch (err) {
    logger.error({ err }, 'Customers fetch error');
    res.status(500).json({ message: "Failed to fetch customers" });
  }
};

exports.getCustomerDetail = async (req, res) => {
  try {
    const { merchantId, customerId } = req.params;
    if (!(await merchantHasCustomerOrder(merchantId, customerId))) {
      return res.status(404).json({ message: "Customer not found for this merchant" });
    }

    const customer = await Customer.findById(customerId).lean();
    if (!customer)
      return res.status(404).json({ message: "Customer not found" });

    const orders = await Order.find({ customerId })
      .sort({ createdAt: -1 })
      .lean();
    const scores = await Score.find({ customerId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    const plans = await InstallmentPlan.find({ customerId }).lean();

    res.json({ success: true, customer, orders, scores, plans });
  } catch (err) {
    logger.error({ err }, 'getCustomerDetail error');
    res.status(500).json({ message: "Failed to fetch customer detail" });
  }
};

exports.performAction = async (req, res) => {
  try {
    const { merchantId, customerId } = req.params;
    const { action, reason } = req.body;

    if (!(await merchantHasCustomerOrder(merchantId, customerId))) {
      return res.status(404).json({ message: "Customer not found for this merchant" });
    }
    if (!["approve", "require_deposit", "hold"].includes(action))
      return res.status(400).json({ message: "Invalid action" });

    const customer = await Customer.findById(customerId);
    if (!customer)
      return res.status(404).json({ message: "Customer not found" });

    await MerchantAction.create({ merchantId, customerId, action, reason });
    if (action === "approve")
      customer.scoreBoost = (customer.scoreBoost || 0) + 5;
    if (action === "require_deposit")
      customer.scoreBoost = (customer.scoreBoost || 0) - 5;
    if (action === "hold")
      customer.scoreBoost = (customer.scoreBoost || 0) - 10;
    await customer.save();

    const orders = await Order.find({ customerId }).sort({ createdAt: -1 });

    // enqueue a scoring event for background processing
    await ScoringEvent.create({
      customerId,
      eventType: "merchant_action",
      payload: { action, reason },
      processed: true,
      processedAt: new Date(),
    });

    const updatedOrders = await Order.find({ customerId }).sort({ createdAt: -1 });
    const { scoreDoc, result } = await updateScore(customer, updatedOrders, {
      eventType: "merchant_action",
      action,
      reason,
    });

    return res.json({
      success: true,
      action,
      customer,
      score: result,
      scoreDoc,
    });
  } catch (err) {
    logger.error({ err }, 'Merchant action error');
    res.status(500).json({ message: "Action failed: " + err.message });
  }
};

exports.getSuspiciousActivity = async (req, res) => {
  try {
    const SuspiciousActivity = require("../models/SuspiciousActivity");
    const customerIds = await Order.distinct("customerId", {
      merchantId: req.params.merchantId,
    });
    const activities = await SuspiciousActivity.find({ customerId: { $in: customerIds } })
      .populate("customerId", "name email")
      .sort({ createdAt: -1 })
      .limit(20);
      
    res.json({ success: true, activities });
  } catch (err) {
    logger.error({ err }, 'getSuspiciousActivity error');
    res.status(500).json({ message: "Failed to load suspicious activity" });
  }
};

exports.notifyCustomer = async (req, res) => {
  try {
    const { merchantId, customerId } = req.params;
    const { message } = req.body;
    if (!(await merchantHasCustomerOrder(merchantId, customerId))) {
      return res.status(404).json({ message: "Customer not found for this merchant" });
    }
    
    // In a real app, this would send an email/SMS or push notification
    // For now, we'll simulate it by creating a notification record if we had that model
    // or just logging it.
    logger.info({ customerId, message }, 'NOTIFY: Sending to customer');
    
    // We can use the existing pushNotification lib
    const { pushNotification } = require("../lib/notifications");
    await pushNotification({
        customerId,
        title: "Message from Merchant",
        body: message,
        type: "system" // or "alert"
    });
    
    // Also persist directly if pushNotification doesn't (it seems it relies on socket only?)
    // Let's explicitly create one for history
    const Notification = require("../models/Notification");
    // Find associated user for this customer if possible, often customerId is linked to user
    // In this system, Customer model has email, User model has email.
    // If Notification requires userId, we might need lookup. 
    // BUT looking at schema: customerId OR userId.
    
    await Notification.create({
        customerId,
        title: "Message from Merchant",
        body: message,
        type: "system",
        status: "unread",
        createdAt: new Date()
    });

    res.json({ success: true, message: "Notification sent" });
  } catch (err) {
    logger.error({ err }, 'Notify error');
    res.status(500).json({ message: "Failed to notify customer" });
  }
};
