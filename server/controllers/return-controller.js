const Order = require("../models/Order");
const Customer = require("../models/Customer");
const ScoringEvent = require("../models/ScoringEvent");
const { updateScore } = require("../lib/scoringEngine");

async function updateCustomerScore(order, eventType) {
  const customer = await Customer.findById(order.customerId);
  if (!customer) {
    const error = new Error("Order customer profile not found");
    error.status = 404;
    throw error;
  }
  const orders = await Order.find({ customerId: order.customerId }).sort({
    createdAt: -1,
  });
  await updateScore(customer, orders, {
    eventType,
    orderId: order._id,
  });
}

async function recordProcessedEvent(order, eventType, payload) {
  await ScoringEvent.create({
    customerId: order.customerId,
    eventType,
    payload,
    processed: true,
    processedAt: new Date(),
  });
}

async function requestReturn(req, res) {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (String(order.customerId) !== String(req.user.customerId)) {
    return res.status(403).json({ message: "Not allowed" });
  }

  if (["pending", "failed", "chargeback"].includes(order.status)) {
    return res.status(400).json({ message: "Only completed orders can be returned" });
  }
  if (["approved", "rejected", "requested"].includes(order.returnStatus)) {
    return res.status(400).json({ message: "Return already processed" });
  }

  order.returnStatus = "requested";
  order.returnReason = req.body.reason || "";
  order.returnRequestedAt = new Date();
  await order.save();

  await updateCustomerScore(order, "return_requested");
  await recordProcessedEvent(order, "return_requested", {
    orderId: order._id,
    reason: order.returnReason,
  });

  return res.json({ success: true, order });
}

async function resolveReturn(req, res, status) {
  const order = await Order.findById(req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (String(order.merchantId) !== String(req.user.merchantId)) {
    return res.status(403).json({ message: "Only the order's merchant can resolve this return" });
  }
  if (order.returnStatus !== "requested") {
    return res.status(400).json({ message: "No pending return to resolve" });
  }

  order.returnStatus = status;
  if (status === "approved") {
    order.status = "returned";
    order.returnApprovedAt = new Date();
  }
  await order.save();

  if (status === "approved") {
    await updateCustomerScore(order, "order_returned");
    await recordProcessedEvent(order, "order_returned", { orderId: order._id });
  }

  return res.json({ success: true, order });
}

function approveReturn(req, res) {
  return resolveReturn(req, res, "approved");
}

function rejectReturn(req, res) {
  return resolveReturn(req, res, "rejected");
}

async function listPendingReturns(req, res) {
  const orders = await Order.find({
    merchantId: String(req.user.merchantId),
    returnStatus: "requested",
  })
    .sort({ returnRequestedAt: -1 })
    .lean();
  return res.json({ success: true, orders });
}

module.exports = {
  requestReturn,
  approveReturn,
  rejectReturn,
  listPendingReturns,
};
