const Coupon = require("../models/Coupon");
const CouponUsage = require("../models/CouponUsage");

function couponError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function validateCoupon(code, customerId, subtotal) {
  if (!code) return null;
  const normalizedCode = String(code).trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,32}$/.test(normalizedCode)) throw couponError("Enter a valid coupon code");

  const coupon = await Coupon.findOne({ code: normalizedCode, active: true });
  if (!coupon) throw couponError("This coupon is not available", 404);
  if (coupon.expiresAt && coupon.expiresAt <= new Date()) throw couponError("This coupon has expired", 409);
  if (subtotal < coupon.minOrder) throw couponError(`This coupon requires a minimum order of ₹${coupon.minOrder}`);
  if (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit) throw couponError("This coupon has reached its usage limit", 409);

  const userUses = await CouponUsage.countDocuments({
    couponId: coupon._id,
    customerId,
    status: { $in: ["reserved", "redeemed"] },
  });
  if (userUses >= coupon.perUser) throw couponError("This coupon has already been used on your account", 409);

  const discount = coupon.type === "percent"
    ? subtotal * Math.min(coupon.value, 100) / 100
    : Math.min(subtotal, coupon.value);
  return { coupon, discount: Math.round(discount * 100) / 100 };
}

async function reserveCouponUsage({ coupon, customerId, orderGroupId, discount }) {
  const filter = { _id: coupon._id, active: true };
  if (coupon.usageLimit != null) filter.usedCount = { $lt: coupon.usageLimit };
  const claimed = await Coupon.findOneAndUpdate(filter, { $inc: { usedCount: 1 } }, { new: true });
  if (!claimed) throw couponError("This coupon has reached its usage limit", 409);
  try {
    return await CouponUsage.create({ couponId: coupon._id, customerId, orderGroupId, discount, status: "reserved" });
  } catch (error) {
    await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: -1 } });
    throw error;
  }
}

async function settleCouponUsage(orderGroupId, redeemed) {
  const usage = await CouponUsage.findOne({ orderGroupId });
  if (!usage || usage.status !== "reserved") return;
  if (redeemed) {
    await CouponUsage.updateOne({ _id: usage._id, status: "reserved" }, { $set: { status: "redeemed" } });
    return;
  }
  const removed = await CouponUsage.findOneAndDelete({ _id: usage._id, status: "reserved" });
  if (removed) await Coupon.updateOne({ _id: removed.couponId, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
}

module.exports = { validateCoupon, reserveCouponUsage, settleCouponUsage };