const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");
const Customer = require("../models/Customer");
const Merchant = require("../models/Merchant");
const InstallmentPlan = require("../models/InstallmentPlan");
const ScoringEvent = require("../models/ScoringEvent");
const AuditLog = require("../models/AuditLog");
const { createInstallmentPlan } = require("../lib/installmentEngine");
const { pushNotification } = require("../lib/notifications");
const { updateScore } = require("../lib/scoringEngine");
const { releaseReservedCredit } = require("../lib/creditLimit");

function requestError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function findOwnedOrder(req) {
  const order = await Order.findOne({
    _id: req.params.id,
    merchantId: String(req.user.merchantId),
  });
  if (!order) throw requestError("Order not found", 404);
  return order;
}

function appendHistory(order, status, userId, note) {
  order.status = status;
  order.statusHistory.push({ status, at: new Date(), by: String(userId), note });
}

async function notifyOrder(req, order, title, body) {
  const customer = await Customer.findById(order.customerId).select("userId");
  const merchant = await Merchant.findById(req.user.merchantId).select("userId");
  const metadata = { orderId: String(order._id), orderNumber: order.orderNumber };
  const notifications = [];
  notifications.push(await pushNotification({
    customerId: order.customerId,
    title,
    body,
    type: "order",
    metadata,
  }));
  if (merchant?.userId) {
    notifications.push(await pushNotification({
      userId: merchant.userId,
      title,
      body,
      type: "order",
      metadata,
    }));
  }
  const io = req.app.get("io");
  if (io) {
    if (customer?.userId) {
      io.to(`user:${customer.userId}`).emit("notification:new", notifications[0].toObject());
    }
    if (merchant?.userId && notifications[1]) {
      io.to(`user:${merchant.userId}`).emit("notification:new", notifications[1].toObject());
    }
    io.to(`user:${order.customerId}`).emit("order:updated", { orderId: String(order._id), status: order.status });
    io.to(`merchant:${req.user.merchantId}`).emit("order:updated", { orderId: String(order._id), status: order.status });
  }
}

async function recordTransition(order, userId, note) {
  await ScoringEvent.create({
    customerId: order.customerId,
    eventType: "order_status",
    payload: { orderId: order._id, status: order.status, note },
    processed: true,
    processedAt: new Date(),
  });
  if (["delivered", "returned", "chargeback"].includes(order.status)) {
    const customer = await Customer.findById(order.customerId);
    if (customer) {
      const orders = await Order.find({ customerId: order.customerId });
      await updateScore(customer, orders, {
        eventType: order.status,
        orderId: order._id,
        by: String(userId),
      });
    }
  }
}

exports.listOrders = async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
  const filter = { merchantId: String(req.user.merchantId) };
  if (typeof req.query.status === "string" && req.query.status.trim()) {
    filter.status = req.query.status.trim();
  }
  if (typeof req.query.q === "string" && req.query.q.trim()) {
    const term = req.query.q.trim().slice(0, 100);
    filter.$or = [
      { orderNumber: { $regex: term, $options: "i" } },
      { "items.title": { $regex: term, $options: "i" } },
      { "items.name": { $regex: term, $options: "i" } },
    ];
  }
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    Order.countDocuments(filter),
  ]);
  return res.json({ success: true, orders, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
};

exports.getOrderDetail = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, merchantId: req.user.merchantId }).lean();
  if (!order) throw requestError("Order not found", 404);
  const [customer, scoreEvents, previousOrders] = await Promise.all([
    Customer.findById(order.customerId).select("name email returnRate paymentSuccessRate creditLimit availableCredit lastScore").lean(),
    ScoringEvent.find({ customerId: order.customerId }).sort({ createdAt: -1 }).limit(5).lean(),
    Order.find({ customerId: order.customerId, merchantId: req.user.merchantId, _id: { $ne: order._id } }).sort({ createdAt: -1 }).limit(5).lean(),
  ]);
  const recommendation = order.creditSnapshot?.decision || (order.status === "awaiting_review" ? "manual_review" : "auto_approve");
  return res.json({
    success: true,
    order,
    creditPanel: {
      customer,
      score: order.creditSnapshot?.score ?? customer?.lastScore ?? 50,
      level: order.creditSnapshot?.level ?? "Medium",
      creditLimit: customer?.creditLimit ?? order.creditSnapshot?.creditLimit ?? 0,
      availableCredit: customer?.availableCredit ?? 0,
      onTimePaymentRate: customer?.paymentSuccessRate ?? 1,
      returnRate: customer?.returnRate ?? 0,
      scoreEvents,
      previousOrders,
      reasons: order.creditSnapshot?.reasons || [],
      recommendation,
    },
  });
};

exports.transition = async (req, res) => {
  const { action } = req.params;
  const order = await findOwnedOrder(req);
  const userId = req.user.userId;
  const transitions = {
    accept: { from: ["placed", "awaiting_review"], to: "accepted" },
    reject: { from: ["placed", "awaiting_review"], to: "rejected" },
    pack: { from: ["accepted"], to: "packed" },
    ship: { from: ["packed"], to: "shipped" },
    deliver: { from: ["shipped", "out_for_delivery"], to: "delivered" },
  };
  const transition = transitions[action];
  if (!transition) throw requestError("Unknown order action");
  if (!transition.from.includes(order.status)) {
    throw requestError(`Cannot ${action} an order with status '${order.status}'`, 409);
  }

  if (action === "reject") {
    const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
    if (reason.length < 3 || reason.length > 500) throw requestError("A rejection reason between 3 and 500 characters is required");
    order.rejectionReason = reason;
    for (const item of order.items) {
      if (!mongoose.isValidObjectId(item.productId)) continue;
      await Product.updateOne({ _id: item.productId }, { $inc: { stock: item.qty } });
    }
  } else if (action === "ship") {
    const trackingId = typeof req.body.trackingId === "string" ? req.body.trackingId.trim() : "";
    if (trackingId.length < 3 || trackingId.length > 120) throw requestError("A valid tracking ID is required to ship");
    order.trackingId = trackingId;
    order.metadata = {
      ...order.metadata,
      carrier: typeof req.body.carrier === "string" ? req.body.carrier.trim().slice(0, 100) : "",
    };
  }

  appendHistory(order, transition.to, userId, req.body.note || "");
  if (action === "accept" && order.paymentOption === "installment") {
    const existingPlan = await InstallmentPlan.exists({ orderId: order._id });
    if (!existingPlan) {
      const plan = await createInstallmentPlan(order, {
        count: order.metadata?.installmentCount || 4,
        score: order.creditSnapshot?.score ?? 50,
      });
      order.metadata = { ...order.metadata, installmentPlanId: String(plan._id) };
    }
  } else if (action === "accept" && order.paymentOption === "pay_later") {
    const existingPlan = await InstallmentPlan.exists({ orderId: order._id });
    if (!existingPlan) {
      const days = order.metadata?.payLaterDays || 30;
      await InstallmentPlan.create({
        type: "pay_later",
        customerId: order.customerId,
        orderId: order._id,
        totalAmount: order.total ?? order.amount,
        status: "pending",
        dueDate: new Date(Date.now() + days * 86400000),
        schedule: [],
      });
    }
  }
  if (action === "deliver") order.estimatedDelivery = new Date();
  await order.save();
  if (action === "reject") await releaseReservedCredit(order._id);
  await AuditLog.create({
    actorId: userId,
    actorRole: "merchant",
    action: `order.${action}`,
    resourceType: "order",
    resourceId: String(order._id),
    details: { resultingStatus: order.status, note: req.body.note || "", reason: order.rejectionReason },
  });
  await recordTransition(order, userId, req.body.note || "");
  await notifyOrder(
    req,
    order,
    `Order ${transition.to.replaceAll("_", " ")}`,
    `Order ${order.orderNumber || order._id} is now ${transition.to.replaceAll("_", " ")}.`
  );
  return res.json({ success: true, order });
};
