const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Customer = require("../models/Customer");
const Merchant = require("../models/Merchant");
const Score = require("../models/Score");
const Order = require("../models/Order");
const { calculateScore } = require("../lib/scoringEngine");
const logger = require("../middleware/logger");
const { DEFAULT_MERCHANT_ID, JWT_SECRET } = require("../config/constants");
const { emailPattern } = require("../lib/identity");
const { uniqueStoreSlug } = require("../lib/storeSlug");

const TOKEN_EXPIRES = "7d";
const PUBLIC_ROLES = new Set(["customer", "merchant"]);

function createToken(user, customerId = null, merchantId = null) {
  return jwt.sign(
    {
      userId: String(user._id),
      role: user.role,
      customerId: customerId ? String(customerId) : null,
      merchantId: merchantId ? String(merchantId) : null,
    },
    JWT_SECRET,
    { expiresIn: TOKEN_EXPIRES }
  );
}

async function findOrLinkCustomer(user) {
  let customer = await Customer.findOne({ userId: user._id });
  if (!customer) customer = await Customer.findOne({ email: emailPattern(user.email) });
  if (customer && customer.userId && String(customer.userId) !== String(user._id)) {
    throw new Error("Customer profile is linked to a different account");
  }
  if (customer && !customer.userId) {
    customer.userId = user._id;
    await customer.save();
  }
  return customer;
}

async function findOrLinkMerchant(user) {
  let merchant = await Merchant.findOne({ userId: user._id });
  if (!merchant) merchant = await Merchant.findOne({ email: emailPattern(user.email) });
  if (!merchant) {
    const isDefaultStore = !(await Merchant.exists({ isDefaultStore: true }));
    const storeName = user.name || user.email;
    merchant = await Merchant.create({
      _id: user._id,
      userId: user._id,
      name: storeName,
      email: user.email,
      isDefaultStore,
      storeName,
      slug: await uniqueStoreSlug(storeName),
    });
    if (isDefaultStore) await migrateDefaultStoreOrders(merchant);
  } else if (merchant.userId && String(merchant.userId) !== String(user._id)) {
    throw new Error("Merchant profile is linked to a different account");
  } else if (!merchant.userId) {
    merchant.userId = user._id;
    await merchant.save();
  }
  if (!merchant.storeName || !merchant.slug) {
    merchant.storeName = merchant.storeName || merchant.name || user.email;
    merchant.slug = merchant.slug || await uniqueStoreSlug(merchant.storeName, merchant._id);
    await merchant.save();
  }
  if (!merchant.isDefaultStore && !(await Merchant.exists({ isDefaultStore: true }))) {
    await migrateDefaultStoreOrders(merchant);
  }
  return merchant;
}

async function migrateDefaultStoreOrders(merchant) {
  merchant.isDefaultStore = true;
  await merchant.save();
  await Order.updateMany(
    { merchantId: DEFAULT_MERCHANT_ID },
    { $set: { merchantId: String(merchant._id) } }
  );
}

async function signUp(req, res, next) {
  const { name, email, password, role = "customer" } = req.body;
  const normalizedEmail = email.trim().toLowerCase();

  if (!PUBLIC_ROLES.has(role)) {
    return res.status(400).json({ message: "Only customer and merchant accounts can self-register" });
  }

  try {
    if (await User.findOne({ email: emailPattern(normalizedEmail) })) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const user = new User({ name, email: normalizedEmail, role });
    await user.setPassword(password);
    await user.save();

    let customer = null;
    let merchant = null;
    try {
      if (role === "customer") {
        customer = await Customer.create({
          userId: user._id,
          name,
          email: normalizedEmail,
        });

        const scoreResult = calculateScore(customer.toObject(), []);
        await Score.create({
          customerId: customer._id,
          score: scoreResult.score,
          level: scoreResult.level,
          eventType: "signup",
          reasons: ["New customer account created"],
          reasonsRule: [
            {
              feature: "new_account",
              text: "New customer account created",
              value: scoreResult.score,
              weight: 0,
            },
          ],
        });
      } else {
        const isDefaultStore = !(await Merchant.exists({ isDefaultStore: true }));
        const storeName = name || normalizedEmail;
        merchant = await Merchant.create({
          _id: user._id,
          userId: user._id,
          name: storeName,
          email: normalizedEmail,
          isDefaultStore,
          storeName,
          slug: await uniqueStoreSlug(storeName),
        });
        if (isDefaultStore) await migrateDefaultStoreOrders(merchant);
      }
    } catch (error) {
      if (customer) {
        await Score.deleteMany({ customerId: customer._id });
        await Customer.deleteOne({ _id: customer._id });
      }
      if (merchant) await Merchant.deleteOne({ userId: user._id });
      await User.deleteOne({ _id: user._id });
      throw error;
    }

    const token = createToken(user, customer?._id, merchant?._id);
    return res.status(201).json({
      token,
      user: { _id: user._id, name: user.name, email: user.email, role: user.role },
      customerId: customer?._id ?? null,
      merchantId: merchant?._id ?? null,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Email already registered" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: Object.values(error.errors).map(({ message }) => message).join(", "),
      });
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const email = req.body.email.trim().toLowerCase();
    const user = await User.findOne({ email: emailPattern(email) });
    if (!user || !(await user.validatePassword(req.body.password))) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const customer = user.role === "customer" ? await findOrLinkCustomer(user) : null;
    const merchant = user.role === "merchant" ? await findOrLinkMerchant(user) : null;
    const token = createToken(user, customer?._id, merchant?._id);

    return res.json({
      token,
      user: { _id: user._id, name: user.name, email: user.email, role: user.role },
      customerId: customer?._id ?? null,
      merchantId: merchant?._id ?? null,
    });
  } catch (error) {
    logger.error({ err: error }, "Login error");
    return next(error);
  }
}

module.exports = { signUp, login, createToken };
