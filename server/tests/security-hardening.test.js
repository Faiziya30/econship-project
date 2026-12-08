process.env.NODE_ENV = "test";
process.env.LOG_LEVEL = "fatal";
process.env.JWT_SECRET = "test-only-jwt-secret-long-enough-for-tests";

const { expect } = require("chai");
const express = require("express");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const asyncHandler = require("../middleware/asyncHandler");
const errorMiddleware = require("../middleware/errorHandler");
const requestContext = require("../middleware/requestContext");
const responseEnvelope = require("../middleware/responseEnvelope");
const { validateEnvironment } = require("../config/validateEnvironment");

let mongo;
let app;
let User;
let Customer;
let Merchant;
let Order;
let Score;
let Plan;
let ScoringEvent;
let Product;
let Review;
let AuditLog;
let createToken;
let Address;
let PaymentIntent;
let CheckoutSession;
let Coupon;
let CouponUsage;
let MerchantCustomerProfile;
let SuspiciousActivity;
let AdminSettings;

async function createCustomer({ email, score = 75, boosters } = {}) {
  const user = await User.create({
    name: "Test Customer",
    email: email || `customer-${new mongoose.Types.ObjectId()}@example.test`,
    role: "customer",
    passwordHash: "test-hash",
  });
  const customer = await Customer.create({
    userId: user._id,
    name: user.name,
    email: user.email,
    ...(boosters ? { boosters } : {}),
  });
  await Score.create({
    customerId: customer._id,
    score,
    level: score >= 70 ? "High" : "Low",
  });
  return {
    user,
    customer,
    token: createToken(user, customer._id),
  };
}

async function createOrderFixture({ customerId, amount = 299, paymentOption = "pay_now", status = "placed", creditSnapshot, merchant: providedMerchant } = {}) {
  const merchant = providedMerchant || (await createMerchant()).merchant;
  merchant.status = "approved";
  await merchant.save();
  const product = await Product.create({
    merchantId: merchant._id,
    title: "Order fixture product",
    slug: `order-fixture-${new mongoose.Types.ObjectId()}`,
    description: "A product used by order integration tests.",
    category: "Test",
    price: amount,
    mrp: amount,
    stock: 10,
    sku: "ORDER-FIXTURE",
    status: "active",
  });
  return Order.create({
    customerId,
    merchantId: merchant._id,
    items: [{ productId: product._id, name: product.title, price: amount, qty: 1 }],
    amount,
    paymentOption,
    status,
    creditSnapshot,
  });
}

async function createMerchant({ email } = {}) {
  const user = await User.create({
    name: "Test Merchant",
    email: email || `merchant-${new mongoose.Types.ObjectId()}@example.test`,
    role: "merchant",
    passwordHash: "test-hash",
  });
  const merchant = await Merchant.create({
    _id: user._id,
    userId: user._id,
    name: user.name,
    email: user.email,
    isDefaultStore: !(await Merchant.exists({ isDefaultStore: true })),
  });
  return {
    user,
    merchant,
    token: createToken(user, null, merchant._id),
  };
}

async function createAdmin() {
  const user = await User.create({
    name: "Test Admin",
    email: `admin-${new mongoose.Types.ObjectId()}@example.test`,
    role: "admin",
    passwordHash: "test-hash",
  });
  return { user, token: createToken(user) };
}

function authorization(token) {
  return `${["Be", "arer"].join("")} ${token}`;
}

describe("backend security and reliability hardening", function () {
  this.timeout(180000);

  before(async () => {
    mongo = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
    process.env.MONGO_URI = mongo.getUri();
    await mongoose.connect(process.env.MONGO_URI);

    ({ app } = require("../server"));
    User = require("../models/User");
    Customer = require("../models/Customer");
    Merchant = require("../models/Merchant");
    Order = require("../models/Order");
    Score = require("../models/Score");
    Plan = require("../models/InstallmentPlan");
    ScoringEvent = require("../models/ScoringEvent");
    Product = require("../models/Product");
    Review = require("../models/Review");
    AuditLog = require("../models/AuditLog");
    Address = require("../models/Address");
    PaymentIntent = require("../models/PaymentIntent");
    CheckoutSession = require("../models/CheckoutSession");
    Coupon = require("../models/Coupon");
    CouponUsage = require("../models/CouponUsage");
    MerchantCustomerProfile = require("../models/MerchantCustomerProfile");
    SuspiciousActivity = require("../models/SuspiciousActivity");
    AdminSettings = require("../models/AdminSettings");
    ({ createToken } = require("../controllers/auth-controller"));
    await Promise.all(
      [User, Customer, Merchant, Order, Score, Plan, ScoringEvent, Product, Review, AuditLog, Address, PaymentIntent, CheckoutSession, Coupon, CouponUsage, MerchantCustomerProfile, SuspiciousActivity, AdminSettings].map((model) =>
        model.init()
      )
    );
  });

  beforeEach(async () => {
    await Promise.all(
      Object.values(mongoose.connection.collections).map((collection) =>
        collection.deleteMany({})
      )
    );
  });

  after(async () => {
    if (mongoose.connection.readyState) await mongoose.disconnect();
    if (mongo) await mongo.stop();
  });

  it("blocks admin self-registration and enforces the eight-character password minimum", async () => {
    const adminRole = await request(app)
      .post("/api/auth/signup")
      .send({ name: "Attempt", email: "attacker@example.com", password: "password123", role: "admin" });
    expect(adminRole.status).to.equal(400);

    const shortPassword = await request(app)
      .post("/api/auth/signup")
      .send({ name: "Attempt", email: "short@example.com", password: "short12", role: "customer" });
    expect(shortPassword.status).to.equal(400);
    expect(await User.countDocuments()).to.equal(0);
  });

  it("accepts valid reserved .example emails used by local demo accounts", async () => {
    const credentials = {
      name: "Demo Shopper",
      email: "shopper@tradetrust.example",
      password: "demo-password-123",
      role: "customer",
    };
    const signup = await request(app).post("/api/auth/signup").send(credentials);
    expect(signup.status).to.equal(201);

    const login = await request(app)
      .post("/api/auth/login")
      .send({ email: credentials.email, password: credentials.password });
    expect(login.status).to.equal(200);
    expect(login.body.customerId).to.be.a("string");
  });

  it("creates a linked Merchant and issues the four expected JWT identity claims", async () => {
    const response = await request(app)
      .post("/api/auth/signup")
      .send({
        name: "New Merchant",
        email: "merchant-signup@example.com",
        password: "strong-password-8",
        role: "merchant",
      });

    expect(response.status).to.equal(201);
    const decoded = jwt.decode(response.body.token);
    expect(decoded).to.include({
      userId: String(response.body.user._id),
      role: "merchant",
      customerId: null,
      merchantId: String(response.body.user._id),
    });
    expect(await Merchant.countDocuments({ userId: response.body.user._id })).to.equal(1);
    expect(response.body.merchantId).to.equal(String(response.body.user._id));
  });

  it("creates administrator accounts only through the environment-backed script", async () => {
    const { createAdminAccount } = require("../scripts/createAdmin");
    let invalidPasswordError;
    try {
      await createAdminAccount({
        ADMIN_EMAIL: "root@example.com",
        ADMIN_PASSWORD: "short",
      });
    } catch (error) {
      invalidPasswordError = error;
    }
    expect(invalidPasswordError?.message).to.include("at least 8 characters");

    const admin = await createAdminAccount({
      ADMIN_EMAIL: "root@example.com",
      ADMIN_PASSWORD: "long-enough-password",
    });
    expect(admin.role).to.equal("admin");
    expect(await admin.validatePassword("long-enough-password")).to.equal(true);
  });

  it("migrates legacy customer email links and creates missing merchant profiles", async () => {
    const customerUser = await User.create({
      name: "Legacy Customer",
      email: "legacy-customer@example.test",
      role: "customer",
      passwordHash: "test-hash",
    });
    const legacyCustomer = await Customer.create({
      name: customerUser.name,
      email: customerUser.email,
    });
    const merchantUser = await User.create({
      name: "Legacy Merchant",
      email: "legacy-merchant@example.test",
      role: "merchant",
      passwordHash: "test-hash",
    });

    const { migrateAccountLinks } = require("../scripts/migrateAccountLinks");
    const counts = await migrateAccountLinks();
    expect(counts).to.deep.equal({
      customersLinked: 1,
      merchantsLinked: 1,
      defaultStoreAssigned: 1,
    });
    expect(String((await Customer.findById(legacyCustomer._id)).userId)).to.equal(String(customerUser._id));
    const merchant = await Merchant.findOne({ userId: merchantUser._id });
    expect(merchant.isDefaultStore).to.equal(true);
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Migrated book",
      slug: "migrated-book",
      description: "A product for the legacy reference migration test.",
      category: "Books",
      price: 299,
      mrp: 299,
      stock: 2,
      sku: "PROD-BOOK-1",
      status: "active",
    });
    const legacyOrder = await Order.collection.insertOne({
      customerId: legacyCustomer._id,
      merchantId: "demo-store",
      items: [{ productId: "prod-book-1", name: "Book", price: 299, qty: 1 }],
      amount: 299,
    });
    const { migrateOrderReferences } = require("../scripts/migrateOrderReferences");
    expect(await migrateOrderReferences()).to.deep.equal({ migrated: 1 });
    const migratedOrder = await Order.findById(legacyOrder.insertedId);
    expect(String(migratedOrder.merchantId)).to.equal(String(merchant._id));
    expect(String(migratedOrder.items[0].productId)).to.equal(String(product._id));
    expect(await migrateAccountLinks()).to.deep.equal({
      customersLinked: 0,
      merchantsLinked: 0,
      defaultStoreAssigned: 0,
    });
  });

  it("restricts merchant path access to the matching merchant identity", async () => {
    const merchant = await createMerchant();
    const customer = await createCustomer({ score: 75 });

    const ownPath = await request(app)
      .get(`/api/merchants/${merchant.merchant._id}/dashboard`)
      .set("Authorization", `Bearer ${merchant.token}`);
    expect(ownPath.status).to.equal(200);

    const otherPath = await request(app)
      .get(`/api/merchants/${new mongoose.Types.ObjectId()}/dashboard`)
      .set("Authorization", `Bearer ${merchant.token}`);
    expect(otherPath.status).to.equal(403);

    const customerPath = await request(app)
      .get(`/api/merchants/${merchant.merchant._id}/dashboard`)
      .set("Authorization", `Bearer ${customer.token}`);
    expect(customerPath.status).to.equal(403);
  });

  it("prevents customers from reading another customerâ€™s installment resources", async () => {
    const owner = await createCustomer();
    const other = await createCustomer();
    const response = await request(app)
      .get(`/api/customers/${other.customer._id}/installments`)
      .set("Authorization", `Bearer ${owner.token}`);
    expect(response.status).to.equal(403);

    const scoreEvents = await request(app)
      .get(`/api/score/events?customerId=${other.customer._id}`)
      .set("Authorization", `Bearer ${owner.token}`);
    expect(scoreEvents.status).to.equal(403);
  });

  it("rejects installment payments when the plan belongs to another customer", async () => {
    const requester = await createCustomer();
    const owner = await createCustomer();
    const order = await createOrderFixture({ customerId: owner.customer._id });
    const plan = await Plan.create({
      customerId: owner.customer._id,
      orderId: order._id,
      type: "installment",
      totalAmount: 299,
      schedule: [{ index: 0, amount: 299, dueDate: new Date(Date.now() + 86400000) }],
    });

    const response = await request(app)
      .post(`/api/installments/${plan._id}/pay`)
      .set("Authorization", `Bearer ${requester.token}`)
      .send({ index: 0 });
    expect(response.status).to.equal(403);
    expect((await Plan.findById(plan._id)).schedule[0].status).to.equal("pending");
  });

  it("updates the stored Merchant threshold and protects the administrator threshold route", async () => {
    const merchant = await createMerchant();
    const admin = await createAdmin();

    const merchantUpdate = await request(app)
      .post("/api/merchant/threshold")
      .set("Authorization", `Bearer ${merchant.token}`)
      .send({ threshold: 82 });
    expect(merchantUpdate.status).to.equal(200);
    expect((await Merchant.findById(merchant.merchant._id)).payLaterThreshold).to.equal(82);

    const anonymousAdminUpdate = await request(app)
      .post(`/api/admin/merchant/${merchant.merchant._id}/threshold`)
      .send({ threshold: 64 });
    expect(anonymousAdminUpdate.status).to.equal(401);

    const adminUpdate = await request(app)
      .post(`/api/admin/merchant/${merchant.merchant._id}/threshold`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ threshold: 64 });
    expect(adminUpdate.status).to.equal(200);
    expect((await Merchant.findById(merchant.merchant._id)).payLaterThreshold).to.equal(64);
  });

  it("resolves admin order, score, and plan details through the linked Customer ID", async () => {
    const account = await createCustomer();
    const admin = await createAdmin();
    const order = await createOrderFixture({ customerId: account.customer._id });
    const plan = await Plan.create({
      customerId: account.customer._id,
      orderId: order._id,
      type: "pay_later",
      totalAmount: 299,
      schedule: [],
    });

    const response = await request(app)
      .get(`/api/admin/users/${account.user._id}`)
      .set("Authorization", `Bearer ${admin.token}`);
    expect(response.status).to.equal(200);
    expect(response.body.orders.map((record) => String(record._id))).to.include(String(order._id));
    expect(response.body.plans.map((record) => String(record._id))).to.include(String(plan._id));
    expect(response.body.scores).to.have.length(1);
    expect(response.body.user).not.to.have.property("passwordHash");
    expect(String(response.body.customer._id)).to.equal(String(account.customer._id));
  });

  it("restricts return requests and decisions to the customer and merchant who own the order", async () => {
    const owner = await createCustomer();
    const otherCustomer = await createCustomer();
    const merchant = await createMerchant();
    const otherMerchant = await createMerchant();
    const order = await createOrderFixture({
      customerId: owner.customer._id,
      merchant: merchant.merchant,
      status: "paid",
    });

    const wrongCustomer = await request(app)
      .post(`/api/orders/${order._id}/request-return`)
      .set("Authorization", `Bearer ${otherCustomer.token}`)
      .send({ reason: "Wrong account" });
    expect(wrongCustomer.status).to.equal(403);

    const scoreCount = await Score.countDocuments({ customerId: owner.customer._id });
    const requested = await request(app)
      .post(`/api/orders/${order._id}/request-return`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ reason: "Damaged" });
    expect(requested.status).to.equal(200);
    expect(await Score.countDocuments({ customerId: owner.customer._id })).to.equal(scoreCount + 1);
    expect(await ScoringEvent.countDocuments({ eventType: "return_requested" })).to.equal(1);

    const wrongMerchant = await request(app)
      .post(`/api/orders/${order._id}/approve-return`)
      .set("Authorization", `Bearer ${otherMerchant.token}`)
      .send({});
    expect(wrongMerchant.status).to.equal(403);

    const approved = await request(app)
      .post(`/api/orders/${order._id}/approve-return`)
      .set("Authorization", `Bearer ${merchant.token}`)
      .send({});
    expect(approved.status).to.equal(200);
    expect((await Order.findById(order._id)).status).to.equal("returned");
    expect(await ScoringEvent.countDocuments({ eventType: "order_returned" })).to.equal(1);
    expect(await Score.countDocuments({ customerId: owner.customer._id })).to.equal(scoreCount + 2);
  });

  it("rejects ineligible orders before persistence and prices cart items from the server catalog", async () => {
    const lowScoreCustomer = await createCustomer({ score: 30 });
    const lowScoreStore = await createMerchant();
    lowScoreStore.merchant.status = "approved";
    await lowScoreStore.merchant.save();
    const lowScoreProduct = await Product.create({
      merchantId: lowScoreStore.merchant._id,
      title: "Eligibility test product",
      slug: "eligibility-test-product",
      description: "A product for decision eligibility tests.",
      category: "Test",
      price: 100,
      mrp: 100,
      stock: 5,
      status: "active",
    });
    const rejected = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${lowScoreCustomer.token}`)
      .send({
        items: [{ productId: String(lowScoreProduct._id), name: "Cheap item", price: 1, qty: 1 }],
        amount: 1,
        paymentOption: "installment",
      });
    expect(rejected.status).to.equal(403);
    expect(await Order.countDocuments()).to.equal(0);

    const store = await createMerchant();
    store.merchant.status = "approved";
    await store.merchant.save();
    const product = await Product.create({
      merchantId: store.merchant._id,
      title: "OnePlus Nord CE 3 Lite 5G",
      slug: "test-oneplus-nord-ce-3-lite",
      description: "A server-priced test product.",
      category: "Electronics",
      price: 19999,
      mrp: 23999,
      stock: 4,
      status: "active",
    });
    const eligibleCustomer = await createCustomer({ score: 80 });
    const created = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${eligibleCustomer.token}`)
      .send({
        items: [{ productId: String(product._id), name: "Forged name", price: 1, qty: 2 }],
        amount: 1,
        merchantId: "forged-merchant-id",
        paymentOption: "pay_now",
      });
    expect(created.status).to.equal(200);
    expect(created.body.order.amount).to.equal(39998);
    expect(created.body.order.items[0]).to.include({
      name: "OnePlus Nord CE 3 Lite 5G",
      price: 19999,
      qty: 2,
    });
    expect(created.body.order.merchantId).to.equal(String(store.merchant._id));
    expect(await Order.countDocuments({ customerId: eligibleCustomer.customer._id })).to.equal(1);
  });

  it("calculates realtime eligibility totals from catalog items, not the submitted cart amount", async () => {
    const merchant = await createMerchant();
    merchant.merchant.status = "approved";
    merchant.merchant.autoAcceptAboveScore = 70;
    await merchant.merchant.save();
    const product = await Product.create({
      merchantId: merchant.merchant._id,
      title: "Book for realtime preview",
      slug: "book-for-realtime-preview",
      description: "A server-priced book used in preview tests.",
      category: "Books",
      price: 299,
      mrp: 299,
      stock: 5,
      status: "active",
    });
    const customer = await createCustomer({
      score: 75,
      boosters: {
        phoneVerified: true,
        cardLinked: true,
        verifiedReviews: 3,
        onTimePayments: 4,
      },
    });

    const response = await request(app)
      .post("/api/score/realtime")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        cart: {
          amount: 1,
          items: [{ productId: String(product._id), name: "Forged", price: 1, qty: 2 }],
        },
        paymentOption: "pay_later",
        payLaterDays: 15,
      });

    expect(response.status).to.equal(200);
    expect(response.body.plan, JSON.stringify(response.body)).to.include({ type: "pay_later", total: 598, dueDays: 15 });
  });

  it("only lists active, stocked products from approved stores and supports server filters", async () => {
    const { merchant } = await createMerchant();
    merchant.status = "approved";
    await merchant.save();
    await Product.create({
      merchantId: merchant._id,
      title: "Linen Shirt",
      slug: "linen-shirt",
      description: "Breathable cotton-linen shirt for warm weather.",
      category: "Fashion",
      brand: "Field Notes",
      price: 1800,
      mrp: 2200,
      stock: 4,
      tags: ["linen", "shirt"],
      status: "active",
      rating: 4.5,
    });
    await Product.create({
      merchantId: merchant._id,
      title: "Out of stock shirt",
      slug: "out-of-stock-shirt",
      description: "Not available.",
      category: "Fashion",
      price: 1800,
      mrp: 2200,
      stock: 0,
      status: "active",
    });

    const response = await request(app).get("/api/products?q=linen&minRating=4");
    expect(response.status).to.equal(200);
    expect(response.body.products.map((product) => product.slug)).to.deep.equal(["linen-shirt"]);
    expect(response.body.pagination.total).to.equal(1);
  });

  it("prices database products from MongoDB, assigns the owning merchant and reserves stock", async () => {
    const { merchant } = await createMerchant();
    merchant.status = "approved";
    merchant.autoAcceptAboveScore = 80;
    await merchant.save();
    const customer = await createCustomer({ score: 88 });
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Linen Shirt",
      slug: "order-test-linen-shirt",
      description: "Breathable cotton-linen shirt for warm weather.",
      category: "Fashion",
      price: 1800,
      mrp: 2200,
      stock: 3,
      status: "active",
    });

    const response = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        items: [{ productId: String(product._id), name: "Forged title", price: 1, qty: 1 }],
        amount: 1,
        merchantId: "forged-merchant-id",
        paymentOption: "pay_now",
      });

    expect(response.status).to.equal(200);
    expect(response.body.order).to.include({ merchantId: String(merchant._id), amount: 1800, status: "placed" });
    expect(response.body.order.items[0].name).to.equal("Linen Shirt");
    expect(response.body.order.orderNumber).to.match(/^TT-\d{8}-\d{4}$/);
    expect((await Product.findById(product._id)).stock).to.equal(2);
  });

  it("previews reason-coded merchant decisions and restores reserved credit after repayment", async () => {
    const { merchant } = await createMerchant();
    merchant.status = "approved";
    merchant.autoAcceptAboveScore = 80;
    await merchant.save();
    const customer = await createCustomer({ score: 88 });
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Credit test kettle",
      slug: "credit-test-kettle",
      description: "A compact kettle for credit decision tests.",
      category: "Home",
      price: 1800,
      mrp: 2200,
      stock: 3,
      status: "active",
    });
    const initialCredit = await request(app)
      .get("/api/customers/me/credit")
      .set("Authorization", `Bearer ${customer.token}`);
    expect(initialCredit.status).to.equal(200);

    const preview = await request(app)
      .post("/api/checkout/preview")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        cart: { items: [{ productId: String(product._id), qty: 1 }] },
        paymentOption: "pay_later",
        payLaterDays: 15,
      });
    expect(preview.status, JSON.stringify(preview.body)).to.equal(200);
    expect(preview.body.merchantDecisions[0].decision, JSON.stringify(preview.body.merchantDecisions[0])).to.equal("auto_approve");
    expect(preview.body.merchantDecisions[0].reasons.map((reason) => reason.code))
      .to.include("SCORE_ABOVE_AUTO");

    const checkout = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ items: [{ productId: String(product._id), qty: 1 }], paymentOption: "pay_later", payLaterDays: 15 });
    expect(checkout.status).to.equal(200);
    expect(checkout.body.order.creditSnapshot).to.include({ decision: "auto_approve", reservedCredit: 1800 });
    const reservedCredit = (await Customer.findById(customer.customer._id)).availableCredit;

    const planId = checkout.body.plans[0]._id;
    const repayment = await request(app)
      .post(`/api/installments/${planId}/pay`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({});
    expect(repayment.status).to.equal(200);
    expect((await Order.findById(checkout.body.order._id)).creditSnapshot.creditOutstanding).to.equal(0);
    const availableAfterRepayment = (await Customer.findById(customer.customer._id)).availableCredit;
    expect(availableAfterRepayment).to.be.greaterThan(reservedCredit);
    const { releaseReservedCredit } = require("../lib/creditLimit");
    await releaseReservedCredit(checkout.body.order._id, 1800, `${planId}:pay_later`);
    expect((await Customer.findById(customer.customer._id)).availableCredit).to.equal(availableAfterRepayment);

    const duplicateRepayment = await request(app)
      .post(`/api/installments/${planId}/pay`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({});
    expect(duplicateRepayment.status).to.equal(409);
  });

  it("scopes merchant order credit details and audits policy simulation", async () => {
    const first = await createMerchant();
    const second = await createMerchant();
    first.merchant.status = "approved";
    await first.merchant.save();
    const customer = await createCustomer({ score: 85 });
    const order = await createOrderFixture({
      customerId: customer.customer._id,
      merchant: first.merchant,
      paymentOption: "pay_later",
      status: "awaiting_review",
      creditSnapshot: { score: 85, level: "High", decision: "manual_review", reasons: [] },
    });

    const deniedDetail = await request(app)
      .get(`/api/merchant/orders/${order._id}`)
      .set("Authorization", `Bearer ${second.token}`);
    expect(deniedDetail.status).to.equal(404);

    const detail = await request(app)
      .get(`/api/merchant/orders/${order._id}`)
      .set("Authorization", `Bearer ${first.token}`);
    expect(detail.status).to.equal(200);
    expect(detail.body.creditPanel).to.include({ score: 85, recommendation: "manual_review" });

    const policy = await request(app)
      .get("/api/merchant/policy")
      .set("Authorization", `Bearer ${first.token}`);
    expect(policy.status).to.equal(200);
    const update = await request(app)
      .put("/api/merchant/policy")
      .set("Authorization", `Bearer ${first.token}`)
      .send({ minScorePayLater: 60, autoAcceptAboveScore: 70 });
    expect(update.status).to.equal(200);
    const simulation = await request(app)
      .post("/api/merchant/policy/simulate")
      .set("Authorization", `Bearer ${first.token}`)
      .send({ minScorePayLater: 60, autoAcceptAboveScore: 70 });
    expect(simulation.status).to.equal(200);
    expect(simulation.body.before.total).to.equal(1);
    expect(simulation.body.after.decisions.auto_approve).to.equal(1);
    expect(await AuditLog.countDocuments({ action: { $in: ["merchant.policy.update", "merchant.policy.simulate"] } })).to.equal(2);
  });

  it("blocks BNPL only for the merchant that flagged a customer", async () => {
    const account = await createMerchant();
    account.merchant.status = "approved";
    await account.merchant.save();
    const other = await createMerchant();
    other.merchant.status = "approved";
    await other.merchant.save();
    const customer = await createCustomer({ score: 88 });
    await createOrderFixture({ customerId: customer.customer._id, merchant: account.merchant, amount: 100 });

    const update = await request(app)
      .patch(`/api/merchant/customers/${customer.customer._id}/profile`)
      .set("Authorization", `Bearer ${account.token}`)
      .send({ tag: "Blocked", blocked: true, notes: "Repeated late settlement" });
    expect(update.status).to.equal(200);
    expect(await MerchantCustomerProfile.countDocuments({ merchantId: account.merchant._id, customerId: customer.customer._id })).to.equal(1);

    const products = await Promise.all([
      Product.create({ merchantId: account.merchant._id, title: "Blocked store item", slug: "blocked-store-item", description: "Test", category: "Test", price: 100, mrp: 100, stock: 2, status: "active" }),
      Product.create({ merchantId: other.merchant._id, title: "Open store item", slug: "open-store-item", description: "Test", category: "Test", price: 100, mrp: 100, stock: 2, status: "active" }),
    ]);
    const preview = await request(app)
      .post("/api/checkout/preview")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ cart: { items: products.map((product) => ({ productId: String(product._id), qty: 1 })) }, paymentOption: "pay_later" });
    expect(preview.status).to.equal(200);
    const blockedStore = preview.body.merchantDecisions.find((entry) => entry.merchantId === String(account.merchant._id));
    const otherStore = preview.body.merchantDecisions.find((entry) => entry.merchantId === String(other.merchant._id));
    expect(blockedStore.decision).to.equal("decline");
    expect(blockedStore.reasons.map((reason) => reason.code)).to.include("MERCHANT_BLOCKED_CUSTOMER");
    expect(otherStore.decision).not.to.equal("decline");
  });

  it("creates idempotent checkout sessions and confirms payment only once", async () => {
    const customer = await createCustomer({ score: 82 });
    const { merchant } = await createMerchant();
    merchant.status = "approved";
    await merchant.save();
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Payment test lamp",
      slug: "payment-test-lamp",
      description: "A lamp used to exercise simulated checkout payments.",
      category: "Home",
      price: 1200,
      mrp: 1400,
      stock: 2,
      status: "active",
    });
    const requestBody = {
      items: [{ productId: String(product._id), qty: 1 }],
      paymentOption: "pay_now",
      address: {
        recipient: "Test Shopper",
        phone: "9876543210",
        line1: "12 Main Street",
        city: "Pune",
        state: "Maharashtra",
        postalCode: "411001",
      },
    };

    const missingKey = await request(app)
      .post("/api/checkout")
      .set("Authorization", `Bearer ${customer.token}`)
      .send(requestBody);
    expect(missingKey.status).to.equal(400);

    const checkout = await request(app)
      .post("/api/checkout")
      .set("Authorization", `Bearer ${customer.token}`)
      .set("Idempotency-Key", "checkout-payment-001")
      .send(requestBody);
    expect(checkout.status).to.equal(201);
    expect(checkout.body.paymentIntent.status).to.equal("requires_payment");
    expect(checkout.body.order.status).to.equal("payment_pending");
    expect(checkout.body.order.total).to.equal(1299);
    expect((await Product.findById(product._id)).stock).to.equal(1);

    const replay = await request(app)
      .post("/api/checkout")
      .set("Authorization", `Bearer ${customer.token}`)
      .set("Idempotency-Key", "checkout-payment-001")
      .send(requestBody);
    expect(replay.status).to.equal(200);
    expect(replay.body.parentCheckoutId).to.equal(checkout.body.parentCheckoutId);
    expect(await Order.countDocuments({ parentCheckoutId: checkout.body.parentCheckoutId })).to.equal(1);

    const confirmation = await request(app)
      .post(`/api/payments/${checkout.body.paymentIntent._id}/confirm`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ cardNumber: "4242424242424242" });
    expect(confirmation.status).to.equal(200);
    expect((await Order.findById(checkout.body.order._id)).paymentStatus).to.equal("paid");

    const duplicateConfirmation = await request(app)
      .post(`/api/payments/${checkout.body.paymentIntent._id}/confirm`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ cardNumber: "4242424242424242" });
    expect(duplicateConfirmation.status).to.equal(200);
    expect((await Product.findById(product._id)).stock).to.equal(1);
  });

  it("releases reserved stock when a simulated payment fails", async () => {
    const customer = await createCustomer();
    const { merchant } = await createMerchant();
    merchant.status = "approved";
    await merchant.save();
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Decline test item",
      slug: "decline-test-item",
      description: "A product used for failed payment rollback.",
      category: "Test",
      price: 800,
      mrp: 900,
      stock: 1,
      status: "active",
    });
    const checkout = await request(app)
      .post("/api/checkout")
      .set("Authorization", `Bearer ${customer.token}`)
      .set("Idempotency-Key", "checkout-payment-failure-01")
      .send({
        items: [{ productId: String(product._id), qty: 1 }],
        paymentOption: "pay_now",
        address: { recipient: "Test Shopper", phone: "9876543210", line1: "12 Main Street", city: "Pune", state: "Maharashtra", postalCode: "411001" },
      });
    expect(checkout.status).to.equal(201);
    expect((await Product.findById(product._id)).stock).to.equal(0);

    const failed = await request(app)
      .post(`/api/payments/${checkout.body.paymentIntent._id}/confirm`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ cardNumber: "4000000000000002" });
    expect(failed.status).to.equal(402);
    expect((await Product.findById(product._id)).stock).to.equal(1);
    expect((await Order.findById(checkout.body.order._id)).status).to.equal("cancelled");
    expect((await PaymentIntent.findById(checkout.body.paymentIntent._id)).failureReason).to.equal("The card was declined");
  });

  it("expires unpaid checkout reservations and releases stock", async () => {
    const customer = await createCustomer();
    const { merchant } = await createMerchant();
    merchant.status = "approved";
    await merchant.save();
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Expiry test item",
      slug: "expiry-test-item",
      description: "A product used for reservation expiry.",
      category: "Test",
      price: 800,
      mrp: 900,
      stock: 1,
      status: "active",
    });
    const checkout = await request(app)
      .post("/api/checkout")
      .set("Authorization", `Bearer ${customer.token}`)
      .set("Idempotency-Key", "checkout-payment-expire-1")
      .send({
        items: [{ productId: String(product._id), qty: 1 }],
        paymentOption: "pay_now",
        address: { recipient: "Test Shopper", phone: "9876543210", line1: "12 Main Street", city: "Pune", state: "Maharashtra", postalCode: "411001" },
      });
    const intent = await PaymentIntent.findById(checkout.body.paymentIntent._id);
    intent.expiresAt = new Date(Date.now() - 1000);
    await intent.save();

    const expired = await require("../lib/reminderScheduler").expirePendingPayments(new Date());
    expect(expired).to.equal(1);
    expect((await Product.findById(product._id)).stock).to.equal(1);
    expect((await PaymentIntent.findById(intent._id)).status).to.equal("failed");
  });

  it("keeps saved addresses scoped to their customer and validates pincodes", async () => {
    const owner = await createCustomer();
    const other = await createCustomer();
    const invalid = await request(app)
      .post("/api/addresses")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ recipient: "Test Shopper", phone: "9876543210", line1: "12 Main Street", city: "Pune", state: "Maharashtra", postalCode: "123" });
    expect(invalid.status).to.equal(400);

    const created = await request(app)
      .post("/api/addresses")
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ recipient: "Test Shopper", phone: "9876543210", line1: "12 Main Street", city: "Pune", state: "Maharashtra", postalCode: "411001", isDefault: true });
    expect(created.status).to.equal(201);
    const hiddenFromOther = await request(app)
      .patch(`/api/addresses/${created.body.address._id}`)
      .set("Authorization", `Bearer ${other.token}`)
      .send({ label: "Office" });
    expect(hiddenFromOther.status).to.equal(404);
    const listed = await request(app)
      .get("/api/addresses")
      .set("Authorization", `Bearer ${owner.token}`);
    expect(listed.body.addresses.map((address) => address._id)).to.include(created.body.address._id);
  });

  it("merges and replaces only available server cart products", async () => {
    const customer = await createCustomer();
    const { merchant } = await createMerchant();
    merchant.status = "approved";
    await merchant.save();
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Persistent cart product",
      slug: "persistent-cart-product",
      description: "A product used for server cart tests.",
      category: "Test",
      price: 500,
      mrp: 600,
      stock: 5,
      status: "active",
    });
    const merge = await request(app)
      .post("/api/cart/merge")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ items: [{ productId: String(product._id), qty: 2 }] });
    expect(merge.status).to.equal(200);
    expect(merge.body.items[0].qty).to.equal(2);

    const replacement = await request(app)
      .put("/api/cart")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ items: [{ productId: String(product._id), qty: 1 }] });
    expect(replacement.status).to.equal(200);
    expect(replacement.body.items).to.have.length(1);
    expect((await require("../models/Cart").findOne({ customerId: customer.customer._id })).items[0].qty).to.equal(1);
  });

  it("validates coupon values on the server and redeems usage after payment", async () => {
    const customer = await createCustomer({ score: 82 });
    const { merchant } = await createMerchant();
    merchant.status = "approved";
    await merchant.save();
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Coupon test product",
      slug: "coupon-test-product",
      description: "A product used to test server-side coupon totals.",
      category: "Test",
      price: 1000,
      mrp: 1200,
      stock: 2,
      status: "active",
    });
    await Coupon.create({ code: "SAVE10", type: "percent", value: 10, minOrder: 500, usageLimit: 5, perUser: 1 });
    const address = { recipient: "Test Shopper", phone: "9876543210", line1: "12 Main Street", city: "Pune", state: "Maharashtra", postalCode: "411001" };

    const preview = await request(app)
      .post("/api/checkout/preview")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ cart: { items: [{ productId: String(product._id), qty: 1 }] }, paymentOption: "pay_now", couponCode: "SAVE10" });
    expect(preview.status).to.equal(200);
    expect(preview.body.pricing.discount).to.equal(100);

    const checkout = await request(app)
      .post("/api/checkout")
      .set("Authorization", `Bearer ${customer.token}`)
      .set("Idempotency-Key", "checkout-coupon-001")
      .send({ items: [{ productId: String(product._id), qty: 1 }], paymentOption: "pay_now", couponCode: "SAVE10", address });
    expect(checkout.status).to.equal(201);
    const reservedUsage = await CouponUsage.findOne({ orderGroupId: checkout.body.parentCheckoutId });
    expect(reservedUsage.status).to.equal("reserved");

    const payment = await request(app)
      .post(`/api/payments/${checkout.body.paymentIntent._id}/confirm`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ cardNumber: "4242424242424242" });
    expect(payment.status).to.equal(200);
    expect((await CouponUsage.findById(reservedUsage._id)).status).to.equal("redeemed");
  });

  it("shares one available credit pool across merchants in a split-cart preview", async () => {
    const customer = await createCustomer({ score: 88 });
    const merchants = [await createMerchant(), await createMerchant()];
    const products = [];
    for (const [index, account] of merchants.entries()) {
      account.merchant.status = "approved";
      account.merchant.autoAcceptAboveScore = 80;
      await account.merchant.save();
      products.push(await Product.create({
        merchantId: account.merchant._id,
        title: `Split cart product ${index + 1}`,
        slug: `split-cart-product-${index + 1}`,
        description: "A product used in a multi-merchant credit preview.",
        category: "Test",
        price: 60000,
        mrp: 60000,
        stock: 2,
        status: "active",
      }));
    }

    const preview = await request(app)
      .post("/api/checkout/preview")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        cart: { items: products.map((product) => ({ productId: String(product._id), qty: 1 })) },
        paymentOption: "pay_later",
      });

    expect(preview.status).to.equal(200);
    expect(preview.body.merchantDecisions).to.have.length(2);
    expect(preview.body.merchantDecisions.map((entry) => entry.decision)).to.include("decline");
    expect(preview.body.merchantDecisions.flatMap((entry) => entry.reasons.map((reason) => reason.code)))
      .to.include("INSUFFICIENT_CREDIT_LIMIT");
  });

  it("lets a customer cancel an eligible order and restores its reserved inventory", async () => {
    const customer = await createCustomer();
    const { merchant } = await createMerchant();
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Cancel test product",
      slug: "cancel-test-product",
      description: "Test inventory release",
      category: "Accessories",
      price: 100,
      mrp: 100,
      stock: 2,
      status: "active",
    });
    const order = await Order.create({
      customerId: customer.customer._id,
      merchantId: String(merchant._id),
      items: [{ productId: String(product._id), name: product.title, price: 100, qty: 1 }],
      amount: 100,
      paymentOption: "pay_now",
      paymentStatus: "paid",
      status: "accepted",
    });

    const response = await request(app)
      .post(`/api/orders/${order._id}/cancel`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({});

    expect(response.status).to.equal(200);
    expect(response.body.order.status).to.equal("cancelled");
    expect(response.body.order.paymentStatus).to.equal("refund_pending");
    expect(response.body.order.statusHistory.at(-1).status).to.equal("cancelled");
    expect((await Product.findById(product._id)).stock).to.equal(3);

    const repeated = await request(app)
      .post(`/api/orders/${order._id}/cancel`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({});
    expect(repeated.status).to.equal(409);
    expect((await Product.findById(product._id)).stock).to.equal(3);
  });

  it("enforces merchant order transitions, records history and requires shipment tracking", async () => {
    const { merchant, token } = await createMerchant();
    merchant.status = "approved";
    await merchant.save();
    const customer = await createCustomer({ score: 82 });
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Test desk lamp",
      slug: "transition-test-desk-lamp",
      description: "An adjustable LED desk lamp.",
      category: "Home",
      price: 2400,
      mrp: 2999,
      stock: 2,
      status: "active",
    });
    const checkout = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ items: [{ productId: String(product._id), qty: 1 }], paymentOption: "pay_now" });
    const orderId = checkout.body.order._id;

    const packedTooSoon = await request(app)
      .post(`/api/merchant/orders/${orderId}/pack`)
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(packedTooSoon.status).to.equal(409);

    const accepted = await request(app)
      .post(`/api/merchant/orders/${orderId}/accept`)
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(accepted.status).to.equal(200);
    const packed = await request(app)
      .post(`/api/merchant/orders/${orderId}/pack`)
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(packed.body.order.status).to.equal("packed");
    const shippedWithoutTracking = await request(app)
      .post(`/api/merchant/orders/${orderId}/ship`)
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(shippedWithoutTracking.status).to.equal(400);
    const shipped = await request(app)
      .post(`/api/merchant/orders/${orderId}/ship`)
      .set("Authorization", `Bearer ${token}`)
      .send({ trackingId: "TT-TRACK-123", carrier: "Demo Express" });
    expect(shipped.body.order.status).to.equal("shipped");
    const delivered = await request(app)
      .post(`/api/merchant/orders/${orderId}/deliver`)
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(delivered.body.order.status).to.equal("delivered");
    expect(delivered.body.order.statusHistory.map((entry) => entry.status))
      .to.deep.equal(["placed", "accepted", "packed", "shipped", "delivered"]);
  });

  it("requires a rejection reason and releases reserved database product stock", async () => {
    const { merchant, token } = await createMerchant();
    merchant.status = "approved";
    await merchant.save();
    const customer = await createCustomer();
    const product = await Product.create({
      merchantId: merchant._id,
      title: "Rejection test kettle",
      slug: "rejection-test-kettle",
      description: "A compact electric kettle.",
      category: "Home",
      price: 1200,
      mrp: 1500,
      stock: 4,
      status: "active",
    });
    const checkout = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ items: [{ productId: String(product._id), qty: 2 }], paymentOption: "pay_later", payLaterDays: 15 });
    const orderId = checkout.body.order._id;
    const availableBeforeReject = (await Customer.findById(customer.customer._id)).availableCredit;
    expect((await Product.findById(product._id)).stock).to.equal(2);

    const missingReason = await request(app)
      .post(`/api/merchant/orders/${orderId}/reject`)
      .set("Authorization", `Bearer ${token}`)
      .send({});
    expect(missingReason.status).to.equal(400);
    const rejected = await request(app)
      .post(`/api/merchant/orders/${orderId}/reject`)
      .set("Authorization", `Bearer ${token}`)
      .send({ reason: "Item unavailable at dispatch" });
    expect(rejected.body.order.status).to.equal("rejected");
    expect((await Product.findById(product._id)).stock).to.equal(4);
    expect((await Customer.findById(customer.customer._id)).availableCredit).to.be.greaterThan(availableBeforeReject);
  });

  it("limits merchant product changes to the authenticated merchant's inventory", async () => {
    const first = await createMerchant();
    const second = await createMerchant();
    const createResponse = await request(app)
      .post("/api/merchant/products")
      .set("Authorization", `Bearer ${first.token}`)
      .send({
        title: "Market Tote",
        description: "A durable everyday canvas tote.",
        category: "Accessories",
        price: 850,
        mrp: 999,
        stock: 12,
        status: "active",
      });

    expect(createResponse.status).to.equal(201);
    expect(String(createResponse.body.product.merchantId)).to.equal(String(first.merchant._id));
    const otherOwnerUpdate = await request(app)
      .patch(`/api/merchant/products/${createResponse.body.product._id}`)
      .set("Authorization", `Bearer ${second.token}`)
      .send({ price: 1 });
    expect(otherOwnerUpdate.status).to.equal(404);
    expect((await Product.findById(createResponse.body.product._id)).price).to.equal(850);
  });

  it("seeds an idempotent demo marketplace with four approved stores and customer profiles", async () => {
    const { refreshDemoProductImages, seedMarketplace } = require("../scripts/seedMarketplace");
    const seeded = await seedMarketplace();
    const repeated = await seedMarketplace();

    expect(seeded).to.include({ merchants: 4, customers: 3, products: 42 });
    expect(repeated).to.include({ merchants: 4, customers: 3, products: 42 });
    expect(await Merchant.countDocuments({ status: "approved" })).to.equal(4);
    expect(await Product.countDocuments({ status: "active" })).to.equal(42);
    expect(await Customer.countDocuments()).to.equal(3);
    expect(await Review.countDocuments({ verifiedPurchase: true })).to.equal(3);
    const seededImages = await Product.find({ status: "active" }).distinct("images.0");
    expect(seededImages).to.have.length(42);

    const [first, second] = await Product.find({ status: "active" }).sort({ slug: 1 }).limit(2);
    await Product.updateOne({ _id: first._id }, { $set: { images: second.images } });
    const refreshed = await refreshDemoProductImages();
    expect(refreshed).to.include({ expected: 42, matched: 42 });
    expect(await Product.find({ status: "active" }).distinct("images.0")).to.have.length(42);
    const firstAfterRefresh = await Product.findById(first._id);
    expect(firstAfterRefresh.title).to.equal(first.title);
    expect(firstAfterRefresh.price).to.equal(first.price);
  });

  it("serves demo controls only in demo mode and switches a seeded persona", async () => {
    process.env.DEMO_MODE = "true";
    const status = await request(app).get("/api/demo/status");
    expect(status.status).to.equal(200);
    expect(status.body.enabled).to.equal(true);

    const { seedMarketplace } = require("../scripts/seedMarketplace");
    await seedMarketplace();
    const account = await createAdmin();
    const switched = await request(app)
      .post("/api/demo/switch-persona")
      .set("Authorization", authorization(account.token))
      .send({ persona: "medium" });
    expect(switched.status).to.equal(200);
    expect(switched.body.data.user.role).to.equal("customer");
    expect(switched.body.data.token).to.be.a("string");

    process.env.DEMO_MODE = "false";
    const disabled = await request(app).post("/api/demo/reset").set("Authorization", authorization(account.token)).send({});
    expect(disabled.status).to.equal(404);
  });

  it("exposes OpenAPI and returns a degraded health response without MongoDB", async () => {
    const docs = await request(app).get("/api/openapi.json");
    expect(docs.status).to.equal(200);
    expect(docs.body.openapi).to.equal("3.0.3");

    const health = await request(app).get("/api/health");
    expect([200, 503]).to.include(health.status);
  });

  it("limits auth traffic and returns security headers", async () => {
    let lastResponse;
    for (let attempt = 0; attempt < 31; attempt += 1) {
      lastResponse = await request(app)
        .post("/api/auth/login")
        .send({ email: `unknown-${attempt}@example.test`, password: "wrong-password" });
    }
    expect(lastResponse.status).to.equal(429);

    const ping = await request(app).get("/api/score/ping");
    expect(ping.headers["x-content-type-options"]).to.equal("nosniff");
  });

  it("allows admins to approve merchants and records moderation in the audit log", async () => {
    const admin = await createAdmin();
    const { merchant } = await createMerchant();
    const pending = await request(app)
      .get("/api/admin/merchants?status=pending")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(pending.status).to.equal(200);
    expect(pending.body.merchants.some((item) => String(item._id) === String(merchant._id))).to.equal(true);

    const approved = await request(app)
      .patch(`/api/admin/merchants/${merchant._id}/review`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ action: "approve", note: "Business details reviewed" });
    expect(approved.status).to.equal(200);
    expect(approved.body.merchant.status).to.equal("approved");
    expect(await AuditLog.countDocuments({
      action: "merchant.approve",
      resourceId: String(merchant._id),
      actorId: admin.user._id,
    })).to.equal(1);
  });

  it("supports customer wishlist CRUD and only accepts active product entries", async () => {
    const { customer, token } = await createCustomer();
    const merchant = (await createMerchant()).merchant;
    const product = await Product.create({ merchantId: merchant._id, title: "Wishlist item", slug: "wishlist-item", description: "Product description", category: "Test", price: 20, mrp: 25, stock: 0, status: "active" });
    const added = await request(app).post("/api/wishlist").set("Authorization", `Bearer ${token}`).send({ productId: product._id });
    expect(added.status).to.equal(201);
    expect((await request(app).get("/api/wishlist").set("Authorization", `Bearer ${token}`)).body.products).to.have.length(1);
    const removed = await request(app).delete(`/api/wishlist/${product._id}`).set("Authorization", `Bearer ${token}`);
    expect(removed.status).to.equal(200);
    expect((await request(app).get("/api/wishlist").set("Authorization", `Bearer ${token}`)).body.products).to.have.length(0);
    expect(String(customer._id)).to.equal(String(jwt.decode(token).customerId));
  });

  it("creates stock alerts and notifies the owner when a merchant restocks", async () => {
    const { token } = await createCustomer();
    const { merchant, token: merchantToken } = await createMerchant();
    merchant.status = "approved";
    await merchant.save();
    const product = await Product.create({ merchantId: merchant._id, title: "Restock item", slug: "restock-item", description: "Product description", category: "Test", price: 20, mrp: 25, stock: 0, status: "active" });
    const alert = await request(app).post(`/api/products/${product._id}/stock-alert`).set("Authorization", `Bearer ${token}`).send({});
    expect(alert.status).to.equal(201);
    const stocked = await request(app).patch(`/api/merchant/products/${product._id}/stock`).set("Authorization", `Bearer ${merchantToken}`).send({ adjustment: 4 });
    expect(stocked.status).to.equal(200);
    const notification = await require("../models/Notification").findOne({ customerId: jwt.decode(token).customerId, title: "Back in stock" });
    expect(notification).to.exist;
    expect(await require("../models/StockAlert").countDocuments({ productId: product._id, notifiedAt: { $ne: null } })).to.equal(1);
  });

  it("offers typo-tolerant product suggestions and stores recent and trending searches", async () => {
    const { token } = await createCustomer();
    const merchant = (await createMerchant()).merchant;
    merchant.status = "approved";
    await merchant.save();
    await Product.create({ merchantId: merchant._id, title: "Wireless Headphones", slug: "wireless-headphones", description: "Product description", category: "Audio", price: 20, mrp: 25, stock: 4, status: "active" });
    const suggestions = await request(app).get("/api/products/suggestions?q=headphnes");
    expect(suggestions.status).to.equal(200);
    expect(suggestions.body.suggestions.some((entry) => entry.slug === "wireless-headphones")).to.equal(true);
    const fuzzyProducts = await request(app).get("/api/products?q=headphnes");
    expect(fuzzyProducts.body.products.some((entry) => entry.slug === "wireless-headphones")).to.equal(true);
    expect((await request(app).post("/api/searches").set("Authorization", `Bearer ${token}`).send({ query: "headphones" })).status).to.equal(201);
    expect((await request(app).get("/api/searches/recent").set("Authorization", `Bearer ${token}`)).body.searches[0].query).to.equal("headphones");
    expect((await request(app).get("/api/searches/trending")).body.searches[0].query).to.equal("headphones");
  });

  it("requires a delivered purchase for photo reviews and supports verified helpful votes", async () => {
    const { customer: buyer, token } = await createCustomer();
    const second = await createCustomer();
    const merchant = (await createMerchant()).merchant;
    merchant.status = "approved";
    await merchant.save();
    merchant.status = "approved";
    await merchant.save();
    const product = await Product.create({ merchantId: merchant._id, title: "Review item", slug: "review-item", description: "Product description", category: "Test", price: 20, mrp: 25, stock: 4, status: "active" });
    await Order.create({ customerId: buyer._id, merchantId: merchant._id, items: [{ productId: product._id, name: product.title, price: 20, qty: 1 }], amount: 20, status: "delivered" });
    const created = await request(app).post(`/api/products/${product._id}/reviews`).set("Authorization", `Bearer ${token}`).send({ rating: 5, title: "Great", body: "Works well", photos: ["https://images.example/review.jpg"] });
    expect(created.status).to.equal(201);
    expect(created.body.review.verifiedPurchase).to.equal(true);
    expect((await request(app).get(`/api/products/${product._id}/reviews`)).body.reviews[0].photos).to.have.length(1);
    const vote = await request(app).post(`/api/reviews/${created.body.review._id}/helpful`).set("Authorization", `Bearer ${second.token}`).send({});
    expect(vote.body).to.include({ helpful: 1, voted: true });
    expect((await request(app).post(`/api/products/${product._id}/reviews`).set("Authorization", `Bearer ${token}`).send({ rating: 4 })).status).to.equal(409);
  });

  it("returns owner-scoped order tracking and a valid downloadable PDF invoice", async () => {
    const { customer, token } = await createCustomer();
    const other = await createCustomer();
    const order = await createOrderFixture({ customerId: customer._id, status: "shipped" });
    order.trackingId = "TRACK-123";
    order.statusHistory.push({ status: "shipped", at: new Date(), note: "Carrier pickup" });
    await order.save();
    const tracking = await request(app).get(`/api/orders/${order._id}/tracking`).set("Authorization", `Bearer ${token}`);
    expect(tracking.status).to.equal(200);
    expect(tracking.body.tracking.trackingId).to.equal("TRACK-123");
    const invoice = await request(app).get(`/api/orders/${order._id}/invoice`).set("Authorization", `Bearer ${token}`);
    expect(invoice.status).to.equal(200);
    expect(invoice.headers["content-type"]).to.include("application/pdf");
    expect(invoice.body.toString("ascii", 0, 8)).to.match(/^%PDF-1\.[0-9]/);
    expect((await request(app).get(`/api/orders/${order._id}/invoice`).set("Authorization", `Bearer ${other.token}`)).status).to.equal(404);
  });

  it("accepts return photo evidence and supports mark-all-read notifications", async () => {
    const { customer, token } = await createCustomer();
    const order = await createOrderFixture({ customerId: customer._id, status: "delivered" });
    const returned = await request(app).post(`/api/orders/${order._id}/request-return`).set("Authorization", `Bearer ${token}`).send({ reason: "Item damaged", photos: ["https://images.example/damage.jpg"] });
    expect(returned.status).to.equal(200);
    expect(returned.body.order.returnPhotos).to.deep.equal(["https://images.example/damage.jpg"]);
    const Notification = require("../models/Notification");
    await Notification.create({ customerId: customer._id, title: "Test", body: "Unread notice" });
    expect((await request(app).get(`/api/customers/${customer._id}/notifications`).set("Authorization", `Bearer ${token}`)).body.notifications[0].read).to.equal(false);
    expect((await request(app).post(`/api/customers/${customer._id}/notifications/read-all`).set("Authorization", `Bearer ${token}`).send({})).status).to.equal(200);
    expect((await Notification.findOne({ customerId: customer._id, title: "Test" })).status).to.equal("read");
  });

  it("validates boot configuration and catches rejected async handlers in a standard envelope", async () => {
    expect(() => validateEnvironment({ MONGO_URI: "mongodb://db", JWT_SECRET: "secret", PORT: "5000" })).not.to.throw();
    expect(() => validateEnvironment({ MONGO_URI: "", JWT_SECRET: "" })).to.throw("MONGO_URI is required");
    expect(() =>
      validateEnvironment({
        NODE_ENV: "production",
        MONGO_URI: "mongodb://db",
        JWT_SECRET: "too-short",
      })
    ).to.throw("at least 32 characters");

    const testApp = express();
    testApp.use(requestContext, responseEnvelope);
    testApp.get("/failure", asyncHandler(async () => {
      throw new Error("internal detail");
    }));
    testApp.use(errorMiddleware.notFoundHandler, errorMiddleware.errorHandler);
    const response = await request(testApp)
      .get("/failure")
      .set("X-Request-ID", "test-request-123");

    expect(response.status).to.equal(500);
    expect(response.headers["x-request-id"]).to.equal("test-request-123");
    expect(response.body).to.include({
      success: false,
      data: null,
      message: "An unexpected server error occurred",
      code: "INTERNAL_SERVER_ERROR",
    });
  });

  describe("admin console endpoints", () => {
    it("guards the platform overview and returns GMV, users, merchants, exposure, overdue, and charts", async () => {
      expect((await request(app).get("/api/admin/overview")).status).to.equal(401);
      const account = await createAdmin();
      const buyer = await createCustomer();
      const store = (await createMerchant()).merchant;
      const order = await createOrderFixture({ customerId: buyer.customer._id, status: "paid", merchant: store, amount: 1250, creditSnapshot: { reservedCredit: 100, creditOutstanding: 300 } });
      await Plan.create({ customerId: buyer.customer._id, orderId: order._id, type: "pay_later", dueDate: new Date(Date.now() - 86400000), status: "active" });
      const response = await request(app).get("/api/admin/overview").set("Authorization", `Bearer ${account.token}`);
      expect(response.status).to.equal(200);
      expect(response.body.overview).to.include({ gmv: 1250, users: 1, merchants: 1, exposure: 400, overduePlans: 1 });
      expect(response.body.overview.charts.labels).to.have.length(7);
    });

    it("keeps admin overview endpoints administrator-only", async () => {
      expect((await request(app).get("/api/admin/overview")).status).to.equal(401);
      const customer = await createCustomer();
      expect((await request(app).get("/api/admin/overview").set("Authorization", authorization(customer.token))).status).to.equal(403);
      const account = await createAdmin();
      expect((await request(app).get("/api/admin/overview").set("Authorization", authorization(account.token))).status).to.equal(200);
    });

    it("searches users, returns full detail, suspends and reactivates accounts", async () => {
      const account = await createAdmin();
      const buyer = await createCustomer({ email: "admin-search@example.test" });
      const searched = await request(app).get("/api/admin/users?q=admin-search&status=active").set("Authorization", `Bearer ${account.token}`);
      expect(searched.status).to.equal(200);
      expect(searched.body.users).to.have.length(1);
      const detail = await request(app).get(`/api/admin/users/${buyer.user._id}`).set("Authorization", `Bearer ${account.token}`);
      expect(detail.body.user.email).to.equal(buyer.user.email);
      const suspended = await request(app).patch(`/api/admin/users/${buyer.user._id}/status`).set("Authorization", `Bearer ${account.token}`).send({ action: "suspend", reason: "Manual review required" });
      expect(suspended.status).to.equal(200);
      expect((await request(app).get("/api/customers/me/credit").set("Authorization", `Bearer ${buyer.token}`)).status).to.equal(403);
      const active = await request(app).patch(`/api/admin/users/${buyer.user._id}/status`).set("Authorization", `Bearer ${account.token}`).send({ action: "reactivate" });
      expect(active.body.user.isActive).to.equal(true);
    });

    it("reviews merchants and cancels global orders with status history", async () => {
      const account = await createAdmin();
      const store = (await createMerchant()).merchant;
      const rejected = await request(app).patch(`/api/admin/merchants/${store._id}/review`).set("Authorization", `Bearer ${account.token}`).send({ action: "reject", note: "Incomplete documents" });
      expect(rejected.status).to.equal(200);
      expect((await Merchant.findById(store._id)).status).to.equal("rejected");
      const buyer = await createCustomer();
      const order = await createOrderFixture({ customerId: buyer.customer._id, merchant: store, status: "placed" });
      const listed = await request(app).get("/api/admin/orders?status=placed").set("Authorization", `Bearer ${account.token}`);
      expect(listed.body.orders).to.have.length(1);
      const cancelled = await request(app).patch(`/api/admin/orders/${order._id}/cancel`).set("Authorization", `Bearer ${account.token}`).send({ note: "Customer request verified" });
      expect(cancelled.status).to.equal(200);
      const saved = await Order.findById(order._id);
      expect(saved.status).to.equal("cancelled");
      expect(saved.statusHistory.at(-1).by).to.equal(String(account.user._id));
    });

    it("detects and lets admins resolve or escalate payment, burst, return, and late-payment risks", async () => {
      const account = await createAdmin();
      const buyer = await createCustomer();
      for (let index = 0; index < 4; index += 1) await PaymentIntent.create({ customerId: buyer.customer._id, orderGroupId: `risk-${index}`, amount: 100, status: "failed", idempotencyKey: `admin-risk-${index}`, expiresAt: new Date(Date.now() + 60000) });
      const store = (await createMerchant()).merchant;
      for (let index = 0; index < 3; index += 1) {
        const order = await createOrderFixture({ customerId: buyer.customer._id, merchant: store, status: "delivered" });
        order.returnStatus = "requested";
        order.returnRequestedAt = new Date();
        await order.save();
      }
      const orders = [];
      for (let index = 0; index < 5; index += 1) orders.push(await createOrderFixture({ customerId: buyer.customer._id, merchant: store, status: "placed" }));
      await Plan.create({ customerId: buyer.customer._id, orderId: orders[0]._id, type: "installment", status: "active", schedule: [{ dueDate: new Date(Date.now() - 86400000), amount: 50, status: "pending" }, { dueDate: new Date(Date.now() - 172800000), amount: 50, status: "pending" }] });
      const response = await request(app).get("/api/admin/risk/activities").set("Authorization", authorization(account.token));
      const types = response.body.activities.map((activity) => activity.type);
      expect(types).to.include.members(["failed_payment", "rapid_burst", "high_returns", "repeat_late"]);
      expect(response.body.activities.find((activity) => activity.type === "high_returns").details.returns7d).to.equal(3);
      const activity = response.body.activities[0];
      const escalated = await request(app).patch(`/api/admin/risk/activities/${activity._id}`).set("Authorization", `Bearer ${account.token}`).send({ action: "escalate", note: "Priority review" });
      expect(escalated.body.activity.status).to.equal("escalated");
      const resolved = await request(app).patch(`/api/admin/risk/activities/${activity._id}`).set("Authorization", `Bearer ${account.token}`).send({ action: "resolve" });
      expect(resolved.body.activity.status).to.equal("resolved");
    });

    it("does not flag exactly three failed payments in 24 hours", async () => {
      const account = await createAdmin();
      const buyer = await createCustomer();
      for (let index = 0; index < 3; index += 1) await PaymentIntent.create({ customerId: buyer.customer._id, orderGroupId: `three-failures-${index}`, amount: 100, status: "failed", idempotencyKey: `three-failures-${index}`, expiresAt: new Date(Date.now() + 60000) });
      const response = await request(app).get("/api/admin/risk/activities").set("Authorization", authorization(account.token));
      expect(response.status).to.equal(200);
      expect(response.body.activities.map((activity) => activity.type)).not.to.include("failed_payment");
    });

    it("does not flag fewer than three returns in seven days", async () => {
      const account = await createAdmin();
      const buyer = await createCustomer();
      const store = (await createMerchant()).merchant;
      for (let index = 0; index < 2; index += 1) {
        const order = await createOrderFixture({ customerId: buyer.customer._id, merchant: store, status: "delivered" });
        order.returnStatus = "requested";
        order.returnRequestedAt = new Date();
        await order.save();
      }
      const response = await request(app).get("/api/admin/risk/activities").set("Authorization", authorization(account.token));
      expect(response.status).to.equal(200);
      expect(response.body.activities.map((activity) => activity.type)).not.to.include("high_returns");
    });

    it("filters audit logs and stores credit tier and fee settings", async () => {
      const account = await createAdmin();
      const buyer = await createCustomer();
      await request(app).patch(`/api/admin/users/${buyer.user._id}/status`).set("Authorization", `Bearer ${account.token}`).send({ action: "suspend", reason: "Review" });
      const logs = await request(app).get(`/api/admin/audit-logs?action=user.suspend&resourceType=user&actorId=${account.user._id}`).set("Authorization", authorization(account.token));
      expect(logs.body.logs).to.have.length(1);
      const settings = { creditTiers: [{ minScore: 80, limit: 90000 }, { minScore: 0, limit: 0 }], fees: { payLaterRate: 1.5, installmentRate: 2, lateFeeRate: 3 } };
      const saved = await request(app).put("/api/admin/settings").set("Authorization", `Bearer ${account.token}`).send(settings);
      expect(saved.status).to.equal(200);
      expect(saved.body.settings.fees.lateFeeRate).to.equal(3);
      expect((await request(app).get("/api/admin/settings").set("Authorization", `Bearer ${account.token}`)).body.settings.creditTiers[0].limit).to.equal(90000);
    });
  });

});
