const crypto = require("node:crypto");
const Address = require("../models/Address");
const CheckoutSession = require("../models/CheckoutSession");
const Coupon = require("../models/Coupon");
const CouponUsage = require("../models/CouponUsage");
const InstallmentPlan = require("../models/InstallmentPlan");
const Order = require("../models/Order");
const PaymentIntent = require("../models/PaymentIntent");
const Product = require("../models/Product");
const { validateCoupon, reserveCouponUsage, settleCouponUsage } = require("../lib/couponService");
const { checkoutPricing } = require("../lib/checkoutPricing");
const { releaseReservedCredit } = require("../lib/creditLimit");
const { previewCheckout: previewService, priceOrderItems, createOrder } = require("../services/orderService");

function requestError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function addressSnapshot(customerId, body) {
  if (body.addressId) {
    const saved = await Address.findOne({ _id: body.addressId, customerId }).lean();
    if (!saved) throw requestError("Choose one of your saved addresses", 404);
    const { _id, customerId: _owner, __v, createdAt, updatedAt, ...snapshot } = saved;
    return snapshot;
  }
  if (!body.address) throw requestError("Select or enter a delivery address");
  return body.address;
}

async function existingSession(key, customerId) {
  const session = await CheckoutSession.findOne({ idempotencyKey: key });
  if (!session) return null;
  if (String(session.customerId) !== String(customerId)) throw requestError("Idempotency key belongs to another customer", 409);
  if (session.status !== "completed") throw requestError("Checkout with this key is still processing", 409);
  const response = { ...session.response };
  const orders = await Order.find({ _id: { $in: session.orderIds } });
  if (orders.length) {
    response.orders = orders;
    response.order = orders[0];
  }
  if (session.paymentIntentId) {
    response.paymentIntent = await PaymentIntent.findById(session.paymentIntentId);
  }
  return response;
}

async function rollbackUnpublishedGroup(groupId, reason) {
  const orders = await Order.find({ parentCheckoutId: groupId, status: { $ne: "cancelled" } });
  for (const order of orders) {
    for (const item of order.items) {
      await Product.updateOne({ _id: item.productId }, { $inc: { stock: item.qty } });
    }
    await releaseReservedCredit(order._id);
    order.status = "cancelled";
    order.paymentStatus = "failed";
    order.reservationExpiresAt = null;
    order.statusHistory.push({ status: "cancelled", at: new Date(), by: "checkout", note: reason });
    await order.save();
  }
  await InstallmentPlan.updateMany(
    { orderId: { $in: orders.map((order) => order._id) }, status: { $in: ["pending", "active", "partial"] } },
    { $set: { status: "cancelled" } }
  );
}

async function preview(req, res) {
  const customerId = req.user.customerId;
  const pricedItems = await priceOrderItems(req.body.cart.items);
  const subtotal = pricedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
  const couponUse = req.body.couponCode
    ? await validateCoupon(req.body.couponCode, customerId, subtotal)
    : null;
  const result = await previewService({
    user: req.user,
    body: { ...req.body, items: req.body.cart.items },
    options: { applyFees: true, discount: couponUse?.discount || 0, couponCode: couponUse?.coupon.code || "" },
  });
  return res.json({ success: true, ...result, coupon: couponUse ? { code: couponUse.coupon.code, discount: couponUse.discount } : null });
}

async function create(req, res) {
  const customerId = req.user.customerId;
  const idempotencyKey = String(req.get("Idempotency-Key") || "").trim();
  if (!/^[\w.:-]{8,128}$/.test(idempotencyKey)) {
    throw requestError("A valid Idempotency-Key header is required");
  }
  const cached = await existingSession(idempotencyKey, customerId);
  if (cached) return res.status(200).json(cached);

  const groupId = crypto.randomUUID();
  let session;
  try {
    session = await CheckoutSession.create({
      customerId,
      idempotencyKey,
      orderGroupId: groupId,
      status: "processing",
    });
  } catch (error) {
    if (error.code === 11000) {
      const duplicate = await existingSession(idempotencyKey, customerId);
      if (duplicate) return res.status(200).json(duplicate);
      throw requestError("Checkout with this key is still processing", 409);
    }
    throw error;
  }

  let couponUse = null;
  let paymentIntent = null;
  try {
    const deliveryAddress = await addressSnapshot(customerId, req.body);
    const pricedItems = await priceOrderItems(req.body.items);
    const subtotal = pricedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    couponUse = req.body.couponCode
      ? await validateCoupon(req.body.couponCode, customerId, subtotal)
      : null;
    const pricing = checkoutPricing(pricedItems, couponUse?.discount || 0);
    if (couponUse) {
      await reserveCouponUsage({
        coupon: couponUse.coupon,
        customerId,
        orderGroupId: groupId,
        discount: couponUse.discount,
      });
    }

    const ordersResult = await createOrder({
      user: req.user,
      body: { ...req.body, address: deliveryAddress },
      options: {
        deferPayNow: req.body.paymentOption === "pay_now",
        addressSnapshot: deliveryAddress,
        parentCheckoutId: groupId,
        applyFees: true,
        discount: couponUse?.discount || 0,
        couponCode: couponUse?.coupon.code || "",
      },
    });

    if (req.body.paymentOption === "pay_now") {
      paymentIntent = await PaymentIntent.create({
        customerId,
        orderGroupId: groupId,
        orderIds: ordersResult.orders.map((order) => order._id),
        amount: ordersResult.orders.reduce((sum, order) => sum + order.total, 0),
        status: "requires_payment",
        method: req.body.paymentMethod || "card",
        idempotencyKey,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        couponCode: couponUse?.coupon.code || "",
        addressSnapshot: deliveryAddress,
        paymentOption: req.body.paymentOption,
      });
    } else if (couponUse) {
      await settleCouponUsage(groupId, true);
    }

    const response = {
      success: true,
      order: ordersResult.order,
      orders: ordersResult.orders,
      plans: ordersResult.plans,
      parentCheckoutId: groupId,
      paymentIntent,
      pricing,
      scoreDoc: ordersResult.scoreDoc,
    };
    session.orderIds = ordersResult.orders.map((order) => order._id);
    session.paymentIntentId = paymentIntent?._id;
    session.status = "completed";
    session.response = response;
    await session.save();
    return res.status(201).json(response);
  } catch (error) {
    await rollbackUnpublishedGroup(groupId, "Checkout could not be completed");
    if (paymentIntent) await PaymentIntent.deleteOne({ _id: paymentIntent._id });
    if (couponUse) await settleCouponUsage(groupId, false);
    await CheckoutSession.deleteOne({ _id: session._id });
    throw error;
  }
}

async function cancelPendingGroup(intent, reason) {
  const orders = await Order.find({
    parentCheckoutId: intent.orderGroupId,
    paymentStatus: "requires_payment",
    status: "payment_pending",
  });
  for (const order of orders) {
    for (const item of order.items) {
      await Product.updateOne({ _id: item.productId }, { $inc: { stock: item.qty } });
    }
    await releaseReservedCredit(order._id);
    order.status = "cancelled";
    order.paymentStatus = "failed";
    order.reservationExpiresAt = null;
    order.statusHistory.push({ status: "cancelled", at: new Date(), by: "payment", note: reason });
    await order.save();
  }
  await InstallmentPlan.updateMany({ orderId: { $in: orders.map((order) => order._id) }, status: { $in: ["pending", "active", "partial"] } }, { $set: { status: "cancelled" } });
  await settleCouponUsage(intent.orderGroupId, false);
}

module.exports = { preview, create, cancelPendingGroup };