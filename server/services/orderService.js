const Order = require("../models/Order");
const Customer = require("../models/Customer");
const Score = require("../models/Score");
const InstallmentPlan = require("../models/InstallmentPlan");
const { createInstallmentPlan } = require("../lib/installmentEngine");
const { updateScore } = require("../lib/scoringEngine");
const { pushNotification } = require("../lib/notifications");
const ScoringEvent = require("../models/ScoringEvent");
const { DEFAULT_MERCHANT_ID } = require("../config/constants");
const Merchant = require("../models/Merchant");
const productCatalog = require("../config/productCatalog");
const Product = require("../models/Product");
const OrderCounter = require("../models/OrderCounter");
const mongoose = require("mongoose");
const crypto = require("node:crypto");

const PAY_LATER_TERMS = [15, 30, 45];

function inputError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function priceItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw inputError("Order items required");
  }

  return items.map(({ productId, qty }) => {
    const product = productCatalog.get(productId);
    if (!product) throw inputError(`Unknown product: ${productId}`);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      throw inputError(`Invalid quantity for ${productId}`);
    }
    return { productId: product.id, name: product.name, price: product.price, qty };
  });
}

async function priceOrderItems(items) {
  if (!Array.isArray(items) || items.length === 0) throw inputError("Order items required");
  for (const item of items) {
    if (!item || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) {
      throw inputError(`Invalid quantity for ${item?.productId || "product"}`);
    }
    if (typeof item.productId !== "string" || !item.productId) throw inputError("Product ID required");
  }

  const databaseIds = items
    .map((item) => item.productId)
    .filter((id) => mongoose.isValidObjectId(id));
  const databaseProducts = databaseIds.length
    ? await Product.find({ _id: { $in: databaseIds }, status: "active" })
        .populate({ path: "merchantId", match: { status: "approved" }, select: "_id" })
        .lean()
    : [];
  const productById = new Map(databaseProducts.map((product) => [String(product._id), product]));
  const defaultMerchantId = String(
    (await Merchant.findOne({ isDefaultStore: true }).select("_id").lean())?._id ??
      DEFAULT_MERCHANT_ID
  );

  return items.map(({ productId, qty }) => {
    const product = productById.get(productId);
    if (product) {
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
        stockManaged: true,
      };
    }
    const legacyProduct = productCatalog.get(productId);
    if (!legacyProduct) throw inputError(`Unknown product: ${productId}`);
    return {
      productId: legacyProduct.id,
      name: legacyProduct.name,
      title: legacyProduct.name,
      image: "",
      price: legacyProduct.price,
      qty,
      merchantId: defaultMerchantId,
      stockManaged: false,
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

async function createDatabaseOrders({ user, body }) {
  const customerId = user?.customerId;
  const items = await priceOrderItems(body.items);
  const paymentOption = body.paymentOption || "pay_now";
  const installmentCount = body.installmentConfig?.count ?? 4;
  const payLaterDays = body.payLaterDays;
  if (!["pay_now", "installment", "pay_later"].includes(paymentOption)) throw inputError("Invalid payment option");
  if (paymentOption === "installment" && (!Number.isInteger(installmentCount) || installmentCount < 1 || installmentCount > 12)) {
    throw inputError("Invalid installment count");
  }
  if (paymentOption === "pay_later" && !PAY_LATER_TERMS.includes(payLaterDays)) throw inputError("Invalid pay-later term");

  const lastScore = await Score.findOne({ customerId }).sort({ createdAt: -1 });
  const customerScore = lastScore?.score ?? 50;
  const scoreLevel = lastScore?.level ?? "Medium";
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.merchantId)) groups.set(item.merchantId, []);
    groups.get(item.merchantId).push(item);
  }

  const decisions = [];
  for (const [merchantId, merchantItems] of groups) {
    const merchant = mongoose.isValidObjectId(merchantId) ? await Merchant.findById(merchantId) : null;
    if (merchantId !== DEFAULT_MERCHANT_ID && (!merchant || merchant.status !== "approved")) {
      throw inputError("A store in your cart is not available for checkout", 409);
    }
    const subtotal = merchantItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    const minimumScore = paymentOption === "installment"
      ? merchant?.minScoreInstallment ?? 40
      : merchant?.minScorePayLater ?? 70;
    if (paymentOption === "installment" && !merchant?.installmentEnabled) {
      throw inputError(`${merchant?.storeName || "This store"} does not offer installments. Choose Pay now instead.`);
    }
    if (paymentOption === "pay_later" && !merchant?.payLaterEnabled) {
      throw inputError(`${merchant?.storeName || "This store"} does not offer Pay Later. Choose Pay now instead.`);
    }
    if (paymentOption !== "pay_now" && customerScore < minimumScore) {
      const alternative = merchant?.requireDepositBelowScore != null && customerScore >= merchant.requireDepositBelowScore
        ? "A 20% deposit may be available; otherwise choose Pay now."
        : "Choose Pay now to complete this order.";
      throw inputError(`${merchant?.storeName || "This store"} requires a score of ${minimumScore} for this payment option. ${alternative}`, 403);
    }
    if (paymentOption !== "pay_now" && subtotal > (merchant?.maxOrderValueForBNPL ?? 100000)) {
      throw inputError(`${merchant?.storeName || "This store"} allows BNPL only up to ₹${merchant?.maxOrderValueForBNPL ?? 100000}. Choose Pay now instead.`, 403);
    }
    const autoAcceptAboveScore = merchant?.autoAcceptAboveScore;
    const status = paymentOption === "pay_now"
      ? "placed"
      : autoAcceptAboveScore != null && customerScore >= autoAcceptAboveScore
        ? "accepted"
        : "awaiting_review";
    decisions.push({ merchantId, merchant, items: merchantItems, subtotal, status, minimumScore });
  }

  const reserved = [];
  const createdOrders = [];
  const createdPlans = [];
  const parentCheckoutId = crypto.randomUUID();
  try {
    for (const item of items.filter((line) => line.stockManaged)) {
      const reservedProduct = await Product.findOneAndUpdate(
        { _id: item.productId, status: "active", stock: { $gte: item.qty } },
        { $inc: { stock: -item.qty } },
        { new: true }
      );
      if (!reservedProduct) throw inputError(`${item.title} is no longer available in the requested quantity`, 409);
      reserved.push(item);
    }

    for (const decision of decisions) {
      const orderNumber = await nextOrderNumber();
      const order = await Order.create({
        orderNumber,
        parentCheckoutId,
        customerId,
        merchantId: decision.merchantId,
        items: decision.items.map(({ productId, name, title, image, price, qty }) => ({
          productId, name, title, image, price, qty,
        })),
        subtotal: decision.subtotal,
        shipping: 0,
        tax: 0,
        total: decision.subtotal,
        amount: decision.subtotal,
        paymentOption,
        status: decision.status,
        paymentStatus: paymentOption === "pay_now" ? "paid" : "pending",
        address: body.address || null,
        creditSnapshot: {
          score: customerScore,
          level: scoreLevel,
          reasons: lastScore?.reasons || [],
        },
        statusHistory: [{
          status: decision.status,
          at: new Date(),
          by: "system",
          note: decision.status === "awaiting_review" ? "Waiting for merchant review" : "Order placed",
        }],
        metadata: { installmentCount, payLaterDays, seededDemo: false },
      });
      createdOrders.push(order);

      if (decision.status === "accepted" && paymentOption === "installment") {
        const plan = await createInstallmentPlan(order, { count: installmentCount, score: customerScore });
        createdPlans.push(plan);
      } else if (decision.status === "accepted" && paymentOption === "pay_later") {
        const dueDate = new Date(Date.now() + payLaterDays * 86400000);
        const plan = await InstallmentPlan.create({
          type: "pay_later",
          customerId,
          orderId: order._id,
          totalAmount: decision.subtotal,
          status: "pending",
          dueDate,
          schedule: [],
        });
        createdPlans.push(plan);
      }

      await pushNotification({
        customerId,
        title: decision.status === "awaiting_review" ? "Order sent for review" : "Order received",
        body: `${order.orderNumber} from ${decision.merchant?.storeName || "the store"} is ${decision.status === "awaiting_review" ? "waiting for the merchant to review" : "confirmed"}.`,
        type: "order",
        metadata: { orderId: order._id, parentCheckoutId },
      });
      if (decision.merchant?.userId) {
        await pushNotification({
          userId: decision.merchant.userId,
          title: "New marketplace order",
          body: `${order.orderNumber} is ready in your orders inbox.`,
          type: "order",
          metadata: { orderId: order._id, parentCheckoutId },
        });
      }
    }

    const customer = await Customer.findById(customerId);
    if (!customer) throw inputError("Customer profile not found", 404);
    const customerOrders = await Order.find({ customerId });
    const { scoreDoc } = await updateScore(customer, customerOrders, {
      eventType: "order",
      orderId: createdOrders[0]?._id,
    });
    for (const order of createdOrders) {
      await ScoringEvent.create({
        customerId,
        eventType: "order",
        payload: { orderId: order._id, amount: order.amount, paymentOption, status: order.status },
        processed: true,
        processedAt: new Date(),
      });
    }
    return { order: createdOrders[0], orders: createdOrders, plans: createdPlans, scoreDoc, parentCheckoutId };
  } catch (error) {
    await Promise.all(createdPlans.map((plan) => InstallmentPlan.deleteOne({ _id: plan._id })));
    await Promise.all(createdOrders.map((order) => Order.deleteOne({ _id: order._id })));
    await Promise.all(reserved.map((item) => Product.updateOne({ _id: item.productId }, { $inc: { stock: item.qty } })));
    throw error;
  }
}

async function createOrder({ user, body }) {
  const customerId = user?.customerId;
  if (!customerId) throw inputError("No customer profile attached", 403);
  if (body.items?.some((item) => mongoose.isValidObjectId(item?.productId))) {
    return createDatabaseOrders({ user, body });
  }

  const items = priceItems(body.items);
  const amount = items.reduce((total, item) => total + item.price * item.qty, 0);
  const paymentOption = body.paymentOption || "pay_now";
  const installmentCount = body.installmentConfig?.count ?? 4;
  const payLaterDays = body.payLaterDays;

  if (!["pay_now", "installment", "pay_later"].includes(paymentOption)) {
    throw inputError("Invalid payment option");
  }
  if (paymentOption === "installment" && (!Number.isInteger(installmentCount) || installmentCount < 1 || installmentCount > 12)) {
    throw inputError("Invalid installment count");
  }
  if (paymentOption === "pay_later" && !PAY_LATER_TERMS.includes(payLaterDays)) {
    throw inputError("Invalid pay-later term");
  }

  const lastScore = await Score.findOne({ customerId }).sort({ createdAt: -1 });
  const customerScore = lastScore?.score ?? 50;
  if (paymentOption === "installment" && customerScore < 40) {
    throw inputError("Not eligible for installments", 403);
  }
  if (paymentOption === "pay_later" && customerScore < 70) {
    throw inputError("Not eligible for Pay Later", 403);
  }

  const order = await Order.create({
    customerId,
    merchantId: String(
      (await Merchant.findOne({ isDefaultStore: true }).select("_id").lean())?._id ??
        DEFAULT_MERCHANT_ID
    ),
    items,
    amount,
    paymentOption,
    status: paymentOption === "pay_now" ? "paid" : "pending",
  });

  let plan = null;
  try {
    if (paymentOption === "installment") {
      plan = await createInstallmentPlan(order, {
        count: installmentCount,
        score: customerScore,
      });
      await pushNotification({
        customerId,
        title: "Installment Plan Created",
        body: `Your order is split into ${plan.schedule.length} payments.`,
      });
    } else if (paymentOption === "pay_later") {
      const dueDate = new Date(Date.now() + payLaterDays * 24 * 60 * 60 * 1000);
      plan = await InstallmentPlan.create({
        type: "pay_later",
        customerId,
        orderId: order._id,
        totalAmount: amount,
        status: "pending",
        dueDate,
        schedule: [],
      });
      await pushNotification({
        customerId,
        title: "Pay Later Approved",
        body: `Your payment of ₹${amount} is due in ${payLaterDays} days.`,
      });
    }
  } catch (error) {
    if (plan) await InstallmentPlan.deleteOne({ _id: plan._id });
    await Order.deleteOne({ _id: order._id });
    throw error;
  }

  const customer = await Customer.findById(customerId);
  if (!customer) {
    if (plan) await InstallmentPlan.deleteOne({ _id: plan._id });
    await Order.deleteOne({ _id: order._id });
    throw inputError("Customer profile not found", 404);
  }

  const orders = await Order.find({ customerId });
  const { scoreDoc } = await updateScore(customer, orders, {
    eventType: "order",
    orderId: order._id,
  });
  await ScoringEvent.create({
    customerId,
    eventType: "order",
    payload: {
      orderId: order._id,
      amount,
      paymentOption,
      status: order.status,
    },
    processed: true,
    processedAt: new Date(),
  });

  return { order, plan, scoreDoc };
}

module.exports = { createOrder, priceItems, priceOrderItems };
