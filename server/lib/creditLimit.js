const Customer = require("../models/Customer");
const Order = require("../models/Order");
const { creditLimitForScore } = require("../config/creditTiers");

async function synchronizeCreditLimit(customer, score) {
  const nextLimit = creditLimitForScore(score);
  const currentLimit = Number.isFinite(customer.creditLimit) ? customer.creditLimit : nextLimit;
  const currentAvailable = Number.isFinite(customer.availableCredit)
    ? customer.availableCredit
    : currentLimit;
  const usedCredit = Math.max(0, currentLimit - currentAvailable);

  customer.creditLimit = nextLimit;
  customer.availableCredit = Math.max(0, nextLimit - usedCredit);
  await customer.save();
  return customer;
}

async function reserveCredit(customerId, amount) {
  if (!(amount > 0)) return;
  const customer = await Customer.findOneAndUpdate(
    { _id: customerId, availableCredit: { $gte: amount } },
    { $inc: { availableCredit: -amount } },
    { new: true }
  );
  if (!customer) {
    const error = new Error("Available credit changed; review the cart and try again.");
    error.status = 409;
    throw error;
  }
  return customer;
}

async function restoreCredit(customerId, amount) {
  if (!(amount > 0)) return;
  await Customer.updateOne({ _id: customerId }, { $inc: { availableCredit: amount } });
}

async function releaseReservedCredit(orderId, requestedAmount = Number.POSITIVE_INFINITY, paymentKey = null) {
  for (;;) {
    const order = await Order.findById(orderId)
      .select("customerId creditSnapshot.creditOutstanding creditSnapshot.releasedPaymentKeys")
      .lean();
    const outstanding = Number(order?.creditSnapshot?.creditOutstanding || 0);
    if (!order || !(outstanding > 0)) return 0;
    if (paymentKey && order.creditSnapshot?.releasedPaymentKeys?.includes(paymentKey)) return 0;

    const amount = Math.min(outstanding, requestedAmount);
    const remaining = Math.max(0, outstanding - amount);
    const filter = { _id: orderId, "creditSnapshot.creditOutstanding": outstanding };
    if (paymentKey) filter["creditSnapshot.releasedPaymentKeys"] = { $ne: paymentKey };
    const updateDocument = {
      $set: {
        "creditSnapshot.creditOutstanding": remaining,
        "creditSnapshot.creditReleased": remaining === 0,
      },
    };
    if (paymentKey) updateDocument.$addToSet = { "creditSnapshot.releasedPaymentKeys": paymentKey };
    const update = await Order.updateOne(filter, updateDocument);
    if (!update.modifiedCount) continue;

    await restoreCredit(order.customerId, amount);
    return amount;
  }
}

module.exports = { synchronizeCreditLimit, reserveCredit, restoreCredit, releaseReservedCredit };