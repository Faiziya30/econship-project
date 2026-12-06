const Order = require("../models/Order");
const Customer = require("../models/Customer");
const Score = require("../models/Score");
const InstallmentPlan = require("../models/InstallmentPlan");
const { createInstallmentPlan } = require("../lib/installmentEngine");
const { updateScore } = require("../lib/scoringEngine");
const { pushNotification } = require("../lib/notifications");
const ScoringEvent = require("../models/ScoringEvent");
const Merchant = require("../models/Merchant");
const Product = require("../models/Product");
const OrderCounter = require("../models/OrderCounter");
const mongoose = require("mongoose");
const crypto = require("node:crypto");
const { evaluate } = require("../lib/creditDecision");
const { synchronizeCreditLimit, reserveCredit, restoreCredit } = require("../lib/creditLimit");
const { checkoutPricing } = require("../lib/checkoutPricing");
const MerchantCustomerProfile = require("../models/MerchantCustomerProfile");

const PAY_LATER_TERMS = [15, 30, 45];

function inputError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function priceOrderItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw inputError("Order items required");
  const quantities = new Map();
  for (const item of items) {
    if (!item || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) {
      throw inputError(`Invalid quantity for ${item?.productId || "product"}`);
    }
    if (!mongoose.isValidObjectId(item.productId)) {
      throw inputError("Each item must reference a marketplace product");
    }
    const productId = String(item.productId);
    quantities.set(productId, (quantities.get(productId) || 0) + item.qty);
    if (quantities.get(productId) > 99) throw inputError("Product quantity cannot exceed 99");
  }

  const products = await Product.find({
    _id: { $in: [...quantities.keys()] },
    status: "active",
  })
    .populate({ path: "merchantId", match: { status: "approved" }, select: "_id" })
    .lean();
  const productsById = new Map(products.map((product) => [String(product._id), product]));

  return [...quantities].map(([productId, qty]) => {
    const product = productsById.get(productId);
    if (!product) throw inputError(`Unknown or unavailable product: ${productId}`, 404);
    if (!product.merchantId) throw inputError("This product's store is not currently approved", 409);
    if (product.stock < qty) throw inputError(`${product.title} does not have enough stock`, 409);
    return {
      productId: String(product._id),
      name: product.title,
      title: product.title,
      image: product.images?.[0] || "",
      price: product.price,
      qty,
      merchantId: String(product.merchantId._id),
    };
  });
}

async function nextOrderNumber() {
  const now = new Date();
  const day = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const counter = await OrderCounter.findOneAndUpdate(
    { day },
    { $inc: { sequence: 1 } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
  return `TT-${day}-${String(counter.sequence).padStart(4, "0")}`;
}

function validatePayment(body) {
  const paymentOption = body.paymentOption || "pay_now";
  const installmentCount = body.installmentConfig?.count ?? 4;
  const payLaterDays = body.payLaterDays ?? 30;
  if (!["pay_now", "installment", "pay_later"].includes(paymentOption)) {
    throw inputError("Invalid payment option");
  }
  if (paymentOption === "installment" && (!Number.isInteger(installmentCount) || installmentCount < 1 || installmentCount > 12)) {
    throw inputError("Invalid installment count");
  }
  if (paymentOption === "pay_later" && !PAY_LATER_TERMS.includes(payLaterDays)) {
    throw inputError("Invalid pay-later term");
  }
  return { paymentOption, installmentCount, payLaterDays };
}

async function prepareCheckout({ user, body, options = {} }) {
  const customerId = user?.customerId;
  if (!customerId) throw inputError("No customer profile attached", 403);
  const items = await priceOrderItems(body.items || body.cart?.items);
  const pricing = checkoutPricing(items, options.discount || 0, { applyFees: options.applyFees === true });
  const { paymentOption, installmentCount, payLaterDays } = validatePayment(body);
  const customer = await Customer.findById(customerId);
  if (!customer) throw inputError("Customer profile not found", 404);

  const lastScore = await Score.findOne({ customerId }).sort({ createdAt: -1 });
  const customerScore = lastScore?.score ?? customer.lastScore ?? 50;
  const scoreLevel = lastScore?.level ?? (customerScore >= 80 ? "High" : customerScore >= 50 ? "Medium" : "Low");
  await synchronizeCreditLimit(customer, customerScore);
  const currentCustomer = await Customer.findById(customerId);
  const recentCutoff = new Date(Date.now() - 90 * 86400000);
  const recentLatePayment = Boolean(await InstallmentPlan.exists({
    customerId,
    $or: [
      { dueDate: { $lt: new Date(), $gte: recentCutoff }, status: { $in: ["pending", "active", "partial"] } },
      { schedule: { $elemMatch: { late: true, paidAt: { $gte: recentCutoff } } } },
    ],
  }));

  const itemsByMerchant = new Map();
  for (const item of items) {
    if (!itemsByMerchant.has(item.merchantId)) itemsByMerchant.set(item.merchantId, []);
    itemsByMerchant.get(item.merchantId).push(item);
  }

  const decisions = [];
  const pricingByMerchant = new Map(pricing.merchants.map((entry) => [entry.merchantId, entry]));
  let remainingCredit = currentCustomer.availableCredit;
  for (const [merchantId, merchantItems] of itemsByMerchant) {
    const merchant = await Merchant.findOne({ _id: merchantId, status: "approved" });
    if (!merchant) throw inputError("A store in your cart is not available for checkout", 409);
    const subtotal = merchantItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    const merchantPricing = pricingByMerchant.get(merchantId);
    const merchantCustomerProfile = paymentOption === "pay_now"
      ? null
      : await MerchantCustomerProfile.findOne({ merchantId, customerId }).select("blocked").lean();
    const creditBeforeDecision = remainingCredit;
    const creditDecision = evaluate({
      customer: {
        returnRate: currentCustomer.returnRate,
        recentLatePayment,
        merchantBlocked: merchantCustomerProfile?.blocked === true,
      },
      score: customerScore,
      merchantPolicy: merchant,
      cart: { items: merchantItems, shipping: merchantPricing.shipping, discount: merchantPricing.discount },
      paymentOption,
      creditLimit: remainingCredit,
    });
    const minimumScore = paymentOption === "installment"
      ? merchant.minScoreInstallment
      : merchant.minScorePayLater;
    const eligible = !["decline", "deposit_required"].includes(creditDecision.decision);
    decisions.push({
      merchantId,
      merchant,
      items: merchantItems,
      subtotal,
      pricing: merchantPricing,
      minimumScore,
      eligible,
      creditBeforeDecision,
      creditDecision,
    });
    if (paymentOption !== "pay_now" && eligible) remainingCredit = Math.max(0, remainingCredit - merchantPricing.total);
  }

  return {
    customerId,
    items,
    paymentOption,
    installmentCount,
    payLaterDays,
    lastScore,
    customerScore,
    scoreLevel,
    availableCredit: currentCustomer.availableCredit,
    creditLimit: currentCustomer.creditLimit,
    pricing,
    decisions,
  };
}

async function previewCheckout({ user, body, options = {} }) {
  const checkout = await prepareCheckout({ user, body, options });
  const amount = checkout.pricing.total;
  const merchantDecisions = checkout.decisions.map((entry) => ({
    merchantId: entry.merchantId,
    storeName: entry.merchant.storeName,
    slug: entry.merchant.slug,
    total: entry.pricing.total,
    subtotal: entry.pricing.subtotal,
    shipping: entry.pricing.shipping,
    tax: entry.pricing.tax,
    discount: entry.pricing.discount,
    eligible: entry.eligible,
    minimumScore: entry.minimumScore,
    decision: entry.creditDecision.decision,
    reasons: entry.creditDecision.reasons,
    requiredDeposit: entry.creditDecision.requiredDeposit,
    maxEligibleAmount: entry.creditDecision.maxEligibleAmount,
    alternatives: entry.creditDecision.alternatives,
  }));
  const score = checkout.customerScore;
  let plan = null;
  if (checkout.paymentOption === "installment" && merchantDecisions.every((entry) => entry.eligible)) {
    const interest = score >= 80 ? 0.03 : score >= 60 ? 0.07 : 0.12;
    const total = +(amount * (1 + interest)).toFixed(2);
    plan = {
      type: "installment",
      interest,
      total,
      per: +(total / checkout.installmentCount).toFixed(2),
      count: checkout.installmentCount,
    };
  } else if (checkout.paymentOption === "pay_later" && merchantDecisions.every((entry) => entry.eligible)) {
    plan = { type: "pay_later", interest: 0, total: amount, dueDays: checkout.payLaterDays };
  }
  const decision = merchantDecisions.some((entry) => entry.decision === "decline")
    ? "decline"
    : merchantDecisions.some((entry) => entry.decision === "deposit_required")
      ? "deposit_required"
      : merchantDecisions.some((entry) => entry.decision === "manual_review")
        ? "manual_review"
        : "auto_approve";
  return {
    approved: merchantDecisions.every((entry) => entry.eligible),
    decision,
    score,
    level: checkout.scoreLevel,
    reasons: merchantDecisions.flatMap((entry) => entry.reasons),
    plan,
    pricing: checkout.pricing,
    merchantDecisions,
  };
}

async function createOrder({ user, body, options = {} }) {
  const checkout = await prepareCheckout({ user, body, options });
  const declined = checkout.decisions.find((entry) => !entry.eligible);
  if (declined) {
    const message = declined.creditDecision.reasons.map((reason) => reason.message).join(" ");
    throw inputError(message || "This payment option is not available for one or more stores.", 403);
  }

  const creditReserved = checkout.paymentOption === "pay_now"
    ? 0
    : checkout.decisions.reduce((sum, entry) => sum + entry.pricing.total, 0);
  const reservedProducts = [];
  const createdOrders = [];
  const createdPlans = [];
  const parentCheckoutId = options.parentCheckoutId || crypto.randomUUID();
  let creditWasReserved = false;
  try {
    await reserveCredit(checkout.customerId, creditReserved);
    creditWasReserved = creditReserved > 0;

    for (const item of checkout.items) {
      const product = await Product.findOneAndUpdate(
        { _id: item.productId, status: "active", stock: { $gte: item.qty } },
        { $inc: { stock: -item.qty } },
        { new: true }
      );
      if (!product) throw inputError(`${item.title} is no longer available in the requested quantity`, 409);
      reservedProducts.push(item);
    }

    for (const entry of checkout.decisions) {
      const status = checkout.paymentOption === "pay_now"
        ? options.deferPayNow ? "payment_pending" : "placed"
        : entry.creditDecision.decision === "auto_approve"
          ? "accepted"
          : "awaiting_review";
      const order = await Order.create({
        orderNumber: await nextOrderNumber(),
        parentCheckoutId,
        customerId: checkout.customerId,
        merchantId: entry.merchantId,
        items: entry.items.map(({ productId, name, title, image, price, qty }) => ({
          productId, name, title, image, price, qty,
        })),
        subtotal: entry.pricing.subtotal,
        shipping: entry.pricing.shipping,
        tax: entry.pricing.tax,
        total: entry.pricing.total,
        amount: entry.pricing.total,
        paymentOption: checkout.paymentOption,
        status,
        paymentStatus: checkout.paymentOption === "pay_now"
          ? options.deferPayNow ? "requires_payment" : "paid"
          : "pending",
        address: options.addressSnapshot || body.address || null,
        reservationExpiresAt: options.deferPayNow ? new Date(Date.now() + 15 * 60 * 1000) : undefined,
        creditSnapshot: {
          score: checkout.customerScore,
          level: checkout.scoreLevel,
          decision: entry.creditDecision.decision,
          reasons: entry.creditDecision.reasons,
          creditLimit: checkout.creditLimit,
          availableCredit: entry.creditBeforeDecision,
          reservedCredit: checkout.paymentOption === "pay_now" ? 0 : entry.pricing.total,
          creditOutstanding: checkout.paymentOption === "pay_now" ? 0 : entry.pricing.total,
          creditReleased: checkout.paymentOption === "pay_now",
        },
        statusHistory: [{
          status,
          at: new Date(),
          by: "system",
          note: status === "awaiting_review" ? "Waiting for merchant review" : "Order placed",
        }],
        metadata: {
          installmentCount: checkout.installmentCount,
          payLaterDays: checkout.payLaterDays,
          couponCode: options.couponCode || "",
          couponDiscount: entry.pricing.discount,
          seededDemo: false,
        },
      });
      createdOrders.push(order);

      if (status === "accepted" && checkout.paymentOption === "installment") {
        const plan = await createInstallmentPlan(order, {
          count: checkout.installmentCount,
          score: checkout.customerScore,
        });
        createdPlans.push(plan);
      } else if (status === "accepted" && checkout.paymentOption === "pay_later") {
        const plan = await InstallmentPlan.create({
          type: "pay_later",
          customerId: checkout.customerId,
          orderId: order._id,
          totalAmount: entry.pricing.total,
          status: "pending",
          dueDate: new Date(Date.now() + checkout.payLaterDays * 86400000),
          schedule: [],
        });
        createdPlans.push(plan);
      }

      await pushNotification({
        customerId: checkout.customerId,
        title: status === "awaiting_review" ? "Order sent for review" : "Order received",
        body: `${order.orderNumber} from ${entry.merchant.storeName} is ${status === "awaiting_review" ? "waiting for the merchant to review" : "confirmed"}.`,
        type: "order",
        metadata: { orderId: order._id, parentCheckoutId },
      });
      if (entry.merchant.userId) {
        await pushNotification({
          userId: entry.merchant.userId,
          title: "New marketplace order",
          body: `${order.orderNumber} is ready in your orders inbox.`,
          type: "order",
          metadata: { orderId: order._id, parentCheckoutId },
        });
      }
    }

    const customer = await Customer.findById(checkout.customerId);
    const customerOrders = await Order.find({ customerId: checkout.customerId });
    const { scoreDoc } = await updateScore(customer, customerOrders, {
      eventType: "order",
      orderId: createdOrders[0]?._id,
    });
    for (const order of createdOrders) {
      await ScoringEvent.create({
        customerId: checkout.customerId,
        eventType: "order",
        payload: { orderId: order._id, amount: order.amount, paymentOption: checkout.paymentOption, status: order.status },
        processed: true,
        processedAt: new Date(),
      });
    }
    return { order: createdOrders[0], orders: createdOrders, plans: createdPlans, scoreDoc, parentCheckoutId };
  } catch (error) {
    await Promise.all(createdPlans.map((plan) => InstallmentPlan.deleteOne({ _id: plan._id })));
    await Promise.all(createdOrders.map((order) => Order.deleteOne({ _id: order._id })));
    await Promise.all(reservedProducts.map((item) => Product.updateOne({ _id: item.productId }, { $inc: { stock: item.qty } })));
    if (creditWasReserved) await restoreCredit(checkout.customerId, creditReserved);
    throw error;
  }
}

module.exports = { createOrder, priceOrderItems, previewCheckout };