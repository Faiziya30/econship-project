const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");
const InstallmentPlan = require("../models/InstallmentPlan");
const PaymentIntent = require("../models/PaymentIntent");
const { createOrder } = require("../services/orderService");
const { releaseReservedCredit } = require("../lib/creditLimit");
const { settleCouponUsage } = require("../lib/couponService");

const handleOrder = async (req, res) => {
  const result = await createOrder({ user: req.user, body: req.body });
  return res.json({ success: true, ...result });
};

async function cancelOrder(req, res) {
  const pendingOrder = await Order.findOne({
    _id: req.params.id,
    customerId: req.user.customerId,
    status: "payment_pending",
  });
  if (pendingOrder) {
    const intent = await PaymentIntent.findOneAndUpdate(
      { orderGroupId: pendingOrder.parentCheckoutId, customerId: req.user.customerId, status: "requires_payment" },
      { $set: { status: "failed", failureReason: "Checkout cancelled by customer" } },
      { new: true }
    );
    if (!intent) return res.status(409).json({ message: "Payment is already processing" });
  }
  const order = await Order.findOneAndUpdate(
    {
      _id: req.params.id,
      customerId: req.user.customerId,
      status: { $in: ["payment_pending", "placed", "awaiting_review", "accepted"] },
    },
    [
      {
        $set: {
          status: "cancelled",
          paymentStatus: {
            $cond: [{ $eq: ["$paymentStatus", "paid"] }, "refund_pending", "cancelled"],
          },
          statusHistory: {
            $concatArrays: [
              { $ifNull: ["$statusHistory", []] },
              [{
                status: "cancelled",
                at: new Date(),
                by: String(req.user.userId),
                note: typeof req.body.reason === "string" ? req.body.reason.trim().slice(0, 500) || "Cancelled by customer" : "Cancelled by customer",
              }],
            ],
          },
        },
      },
    ],
    { new: true }
  );

  if (!order) {
    const existing = await Order.findOne({
      _id: req.params.id,
      customerId: req.user.customerId,
    }).select("status");
    if (!existing) return res.status(404).json({ message: "Order not found" });
    return res.status(409).json({ message: "This order can no longer be cancelled" });
  }

  const stockUpdates = order.items
    .filter((item) => mongoose.isValidObjectId(item.productId) && Number.isInteger(item.qty) && item.qty > 0)
    .map((item) => ({
      updateOne: {
        filter: { _id: item.productId },
        update: { $inc: { stock: item.qty } },
      },
    }));
  if (stockUpdates.length) await Product.bulkWrite(stockUpdates);
  await releaseReservedCredit(order._id);
  await InstallmentPlan.updateMany(
    { orderId: order._id, status: { $in: ["pending", "active", "partial"] } },
    { $set: { status: "cancelled" } }
  );
  if (order.parentCheckoutId) await settleCouponUsage(order.parentCheckoutId, false);

  return res.json({ success: true, order });
}

async function getCheckoutGroup(req, res) {
  const orders = await Order.find({
    parentCheckoutId: req.params.groupId,
    customerId: req.user.customerId,
  })
    .populate({ path: "merchantId", select: "storeName slug" })
    .sort({ createdAt: 1 })
    .lean();
  if (!orders.length) return res.status(404).json({ success: false, message: "Checkout not found" });
  return res.json({ success: true, orders });
}

module.exports = handleOrder;
module.exports.cancelOrder = cancelOrder;
module.exports.getCheckoutGroup = getCheckoutGroup;
