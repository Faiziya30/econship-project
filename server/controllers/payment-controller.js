const Order = require("../models/Order");
const PaymentIntent = require("../models/PaymentIntent");
const { settleCouponUsage } = require("../lib/couponService");
const checkoutController = require("./checkout-controller");

const TEST_CARDS = new Map([
  ["4242424242424242", { success: true }],
  ["4000000000000002", { success: false, reason: "The card was declined" }],
  ["4000000000009995", { success: false, reason: "Insufficient funds" }],
]);

exports.createIntent = async (req, res) => {
  const key = String(req.get("Idempotency-Key") || "").trim();
  if (!/^[\w.:-]{8,128}$/.test(key)) return res.status(400).json({ message: "A valid Idempotency-Key header is required" });
  const existing = await PaymentIntent.findOne({ idempotencyKey: key });
  if (existing) {
    if (String(existing.customerId) !== String(req.user.customerId)) return res.status(409).json({ message: "Idempotency key belongs to another customer" });
    return res.json({ success: true, paymentIntent: existing });
  }

  const orderGroupId = String(req.body.orderGroupId || "");
  const orders = await Order.find({ parentCheckoutId: orderGroupId, customerId: req.user.customerId, paymentStatus: "requires_payment" });
  if (!orders.length) return res.status(404).json({ message: "Pending checkout not found" });
  const paymentIntent = await PaymentIntent.create({
    customerId: req.user.customerId,
    orderGroupId,
    orderIds: orders.map((order) => order._id),
    amount: orders.reduce((sum, order) => sum + order.total, 0),
    status: "requires_payment",
    method: req.body.method || "card",
    idempotencyKey: key,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    paymentOption: "pay_now",
  });
  return res.status(201).json({ success: true, paymentIntent });
};

exports.confirm = async (req, res) => {
  const intent = await PaymentIntent.findOne({ _id: req.params.id, customerId: req.user.customerId });
  if (!intent) return res.status(404).json({ message: "Payment intent not found" });
  if (intent.status === "succeeded") return res.json({ success: true, paymentIntent: intent, replayed: true });
  if (intent.status !== "requires_payment") return res.status(409).json({ message: "This payment intent cannot be confirmed", paymentIntent: intent });
  if (intent.expiresAt <= new Date()) {
    intent.status = "failed";
    intent.failureReason = "Payment window expired";
    await intent.save();
    await checkoutController.cancelPendingGroup(intent, intent.failureReason);
    return res.status(409).json({ message: intent.failureReason, paymentIntent: intent });
  }

  const cardNumber = String(req.body.cardNumber).replace(/[\s-]/g, "");
  const outcome = TEST_CARDS.get(cardNumber);
  if (!outcome) return res.status(400).json({ message: "Use a supported simulated test card" });

  const claimedIntent = await PaymentIntent.findOneAndUpdate(
    { _id: intent._id, status: "requires_payment" },
    { $set: { status: "processing" } },
    { new: true }
  );
  if (!claimedIntent) return res.status(409).json({ message: "This payment intent is already being processed" });

  if (!outcome.success) {
    claimedIntent.status = "failed";
    claimedIntent.failureReason = outcome.reason;
    await claimedIntent.save();
    await checkoutController.cancelPendingGroup(claimedIntent, outcome.reason);
    return res.status(402).json({ success: false, paymentIntent: claimedIntent, message: outcome.reason });
  }

  const orders = await Order.find({ parentCheckoutId: intent.orderGroupId, customerId: req.user.customerId });
  for (const order of orders) {
    order.status = "placed";
    order.paymentStatus = "paid";
    order.reservationExpiresAt = null;
    order.statusHistory.push({ status: "placed", at: new Date(), by: "payment", note: "Simulated payment succeeded" });
    await order.save();
  }
  claimedIntent.status = "succeeded";
  claimedIntent.failureReason = "";
  await claimedIntent.save();
  await settleCouponUsage(claimedIntent.orderGroupId, true);
  return res.json({ success: true, paymentIntent: claimedIntent, orders });
};

exports.webhook = async (req, res) => {
  const { intentId, status, failureReason = "Payment failed" } = req.body;
  if (!["succeeded", "failed"].includes(status)) return res.status(400).json({ message: "Unsupported payment event" });
  const intent = await PaymentIntent.findById(intentId);
  if (!intent) return res.status(404).json({ message: "Payment intent not found" });
  if (["succeeded", "failed"].includes(intent.status)) return res.json({ success: true, replayed: true, paymentIntent: intent });
  if (status === "failed") {
    intent.status = "failed";
    intent.failureReason = String(failureReason).slice(0, 200);
    await intent.save();
    await checkoutController.cancelPendingGroup(intent, intent.failureReason);
    return res.json({ success: true, paymentIntent: intent });
  }
  const orders = await Order.find({ parentCheckoutId: intent.orderGroupId });
  for (const order of orders) {
    order.status = "placed";
    order.paymentStatus = "paid";
    order.reservationExpiresAt = null;
    order.statusHistory.push({ status: "placed", at: new Date(), by: "payment-webhook", note: "Mock payment webhook confirmed payment" });
    await order.save();
  }
  intent.status = "succeeded";
  await intent.save();
  await settleCouponUsage(intent.orderGroupId, true);
  return res.json({ success: true, paymentIntent: intent, orders });
};