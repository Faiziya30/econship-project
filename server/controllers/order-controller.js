const mongoose = require("mongoose");
const Order = require("../models/Order");
const Product = require("../models/Product");
const { createOrder } = require("../services/orderService");

const handleOrder = async (req, res) => {
  const result = await createOrder({ user: req.user, body: req.body });
  return res.json({ success: true, ...result });
};

async function cancelOrder(req, res) {
  const order = await Order.findOneAndUpdate(
    {
      _id: req.params.id,
      customerId: req.user.customerId,
      status: { $in: ["placed", "awaiting_review", "accepted"] },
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
                note: "Cancelled by customer",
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

  return res.json({ success: true, order });
}

module.exports = handleOrder;
module.exports.cancelOrder = cancelOrder;
