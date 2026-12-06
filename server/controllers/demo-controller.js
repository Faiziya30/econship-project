const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Customer = require("../models/Customer");
const Merchant = require("../models/Merchant");
const InstallmentPlan = require("../models/InstallmentPlan");
const Order = require("../models/Order");
const ScoringEvent = require("../models/ScoringEvent");
const { JWT_SECRET } = require("../config/constants");
const { seedMarketplace } = require("../scripts/seedMarketplace");
const { runOnce } = require("../lib/reminderScheduler");

function demoEnabled() {
  return String(process.env.DEMO_MODE).toLowerCase() === "true";
}

function requireDemo(req, res) {
  if (!demoEnabled()) {
    res.status(404).json({ success: false, message: "Demo mode is not enabled", code: "DEMO_DISABLED" });
    return false;
  }
  return true;
}

function createDemoToken(user, customerId = null, merchantId = null) {
  return jwt.sign(
    {
      userId: String(user._id),
      role: user.role,
      customerId: customerId ? String(customerId) : null,
      merchantId: merchantId ? String(merchantId) : null,
    },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

exports.status = async (req, res) => {
  res.json({ success: true, enabled: demoEnabled(), data: { enabled: demoEnabled() } });
};

exports.reset = async (req, res) => {
  if (!requireDemo(req, res)) return;
  const result = await seedMarketplace();
  res.json({ success: true, data: result, message: "Demo marketplace reset" });
};

exports.advanceTime = async (req, res) => {
  if (!requireDemo(req, res)) return;
  const days = Number(req.body?.days);
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    return res.status(400).json({ success: false, message: "days must be an integer from 1 to 365", code: "VALIDATION_ERROR" });
  }

  const shift = days * 24 * 60 * 60 * 1000;
  const plans = await InstallmentPlan.find({ status: { $in: ["pending", "active", "partial"] } });
  let overdueCustomers = new Set();
  for (const plan of plans) {
    if (plan.dueDate) plan.dueDate = new Date(plan.dueDate.getTime() - shift);
    for (const installment of plan.schedule || []) {
      if (installment.dueDate && installment.status === "pending") {
        installment.dueDate = new Date(installment.dueDate.getTime() - shift);
        if (installment.dueDate < new Date()) overdueCustomers.add(String(plan.customerId));
      }
    }
    await plan.save();
  }

  await runOnce();

  let scoreUpdates = 0;
  for (const customerId of overdueCustomers) {
    const customer = await Customer.findById(customerId);
    if (!customer) continue;
    const previous = Number(customer.lastScore ?? 50);
    const next = Math.max(0, previous - Math.min(8, Math.max(2, days)));
    customer.lastScore = next;
    await customer.save();
    await ScoringEvent.create({
      customerId,
      eventType: "demo_time_advance",
      payload: { days, previousScore: previous, newScore: next },
    });
    scoreUpdates += 1;
  }

  const io = req.app.get("io");
  io?.emit("demo:time-advanced", { days, overdueCustomers: overdueCustomers.size, scoreUpdates });
  res.json({ success: true, data: { days, overdueCustomers: overdueCustomers.size, scoreUpdates }, message: `Advanced demo time by ${days} days` });
};

exports.switchPersona = async (req, res) => {
  if (!requireDemo(req, res)) return;
  const persona = String(req.body?.persona || "").toLowerCase();
  const personaMap = {
    low: "ravi.low@tradetrust.example",
    medium: "ananya.mid@tradetrust.example",
    high: "kabir.high@tradetrust.example",
  };

  let user;
  if (persona === "merchant") {
    user = await User.findOne({ email: "gadget@tradetrust.example", role: "merchant" });
  } else if (persona === "admin") {
    user = await User.findOne({ role: "admin", ...(process.env.ADMIN_EMAIL ? { email: String(process.env.ADMIN_EMAIL).toLowerCase() } : {}) });
  } else {
    const email = personaMap[persona];
    if (!email) return res.status(400).json({ success: false, message: "Persona must be low, medium, high, merchant, or admin", code: "VALIDATION_ERROR" });
    user = await User.findOne({ email, role: "customer" });
  }
  if (!user) return res.status(404).json({ success: false, message: "Demo persona is not seeded", code: "DEMO_PERSONA_MISSING" });

  let customerId = null;
  let merchantId = null;
  if (user.role === "customer") customerId = (await Customer.findOne({ userId: user._id }))?._id ?? null;
  if (user.role === "merchant") merchantId = (await Merchant.findOne({ userId: user._id }))?._id ?? null;

  const token = createDemoToken(user, customerId, merchantId);
  res.json({
    success: true,
    data: {
      token,
      user: { _id: user._id, name: user.name, email: user.email, role: user.role },
      customerId: customerId ? String(customerId) : null,
      merchantId: merchantId ? String(merchantId) : null,
    },
    message: `${persona} demo persona activated`,
  });
};
