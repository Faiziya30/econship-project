// controllers/score-controller.js
const { deriveFeatures, calculateScore } = require("../lib/scoringEngine");
const aiAdapter = require("../lib/aiAdapter");
const Customer = require("../models/Customer");
const Order = require("../models/Order");
const { priceOrderItems } = require("../services/orderService");
const mongoose = require("mongoose");

exports.realtimeScore = async (req, res) => {
  try {
    const customerId = req.user.customerId;
    const { paymentOption } = req.body;
    const items = await priceOrderItems(req.body.cart.items);
    const amount = items.reduce((total, item) => total + item.price * item.qty, 0);
    const cart = { items, amount };
    const merchantGroups = new Map();
    for (const item of items) {
      if (!merchantGroups.has(item.merchantId)) merchantGroups.set(item.merchantId, []);
      merchantGroups.get(item.merchantId).push(item);
    }
    const Merchant = require("../models/Merchant");
    const merchantDecisions = [];
    for (const [merchantId, merchantItems] of merchantGroups) {
      const merchant = mongoose.isValidObjectId(merchantId)
        ? await Merchant.findById(merchantId).select("storeName slug minScorePayLater minScoreInstallment payLaterEnabled installmentEnabled maxOrderValueForBNPL")
        : null;
      const minimumScore = paymentOption === "installment"
        ? merchant?.minScoreInstallment ?? 40
        : merchant?.minScorePayLater ?? 70;
      const merchantTotal = merchantItems.reduce((sum, item) => sum + item.price * item.qty, 0);
      const enabled = paymentOption === "pay_now" ||
        (paymentOption === "installment" ? merchant?.installmentEnabled !== false : merchant?.payLaterEnabled !== false);
      merchantDecisions.push({
        merchantId,
        storeName: merchant?.storeName || "TradeTrust store",
        slug: merchant?.slug,
        total: merchantTotal,
        eligible: enabled &&
          (paymentOption === "pay_now" || merchantTotal <= (merchant?.maxOrderValueForBNPL ?? 100000)),
        minimumScore,
      });
    }

    const customer = await Customer.findById(customerId).lean();
    const orders = await Order.find({ customerId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const features = deriveFeatures(customer, orders);
    const ruleResult = calculateScore(customer, orders);

    const payload = {
      features,
      ruleScore: ruleResult.score,
      recentEvents: [{ type: "realtime_check", cart }],
      eventType: "realtime_check",
    };

    let aiResp = null;
    try {
      aiResp = await aiAdapter.callModel(payload);
    } catch (e) {
      const logger = require('../middleware/logger');
      logger.warn({ err: e.message || e }, 'AI realtime call failed');
    }

    const aiScore = aiResp?.score ?? ruleResult.score;
    const finalScore = Math.round(aiScore);
    for (const decision of merchantDecisions) {
      decision.eligible = decision.eligible && (
        paymentOption === "pay_now" ||
        (paymentOption === "installment" ? finalScore >= decision.minimumScore : finalScore >= decision.minimumScore)
      );
    }
    const approvedInstallment = merchantDecisions.every((decision) => decision.eligible);
    const approvedPayLater = merchantDecisions.every((decision) => decision.eligible);
    const installmentCount = req.body.installmentConfig?.count || 4;
    const payLaterDays = req.body.payLaterDays || 30;

    let plan = null;
    if (paymentOption === "installment" && approvedInstallment) {
      const interest = finalScore >= 80 ? 0.03 : finalScore >= 60 ? 0.07 : 0.12;
      const total = +(amount * (1 + interest)).toFixed(2);
      const per = +(total / installmentCount).toFixed(2);
      plan = { type: "installment", interest, total, per, count: installmentCount };
    } else if (paymentOption === "pay_later" && approvedPayLater) {
      plan = {
        type: "pay_later",
        interest: 0,
        total: amount,
        dueDays: payLaterDays,
      };
    }

    return res.json({
      approved:
        paymentOption === "pay_now"
          ? true
          : paymentOption === "installment"
          ? approvedInstallment
          : approvedPayLater,
      score: finalScore,
      level: finalScore >= 80 ? "High" : finalScore >= 50 ? "Medium" : "Low",
      reasons: (aiResp?.reasons?.map((r) => r.text) || [])
        .concat(ruleResult.reasons.map((r) => r.text))
        .slice(0, 6),
      plan,
      merchantDecisions,
    });
  } catch (err) {
    const logger = require('../middleware/logger');
    logger.error({ err }, 'realtimeScore error');
    res.status(err.status || 500).json({ message: err.status ? err.message : "realtime scoring failed" });
  }
};
