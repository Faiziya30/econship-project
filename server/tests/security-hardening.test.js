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
    ({ createToken } = require("../controllers/auth-controller"));
    await Promise.all(
      [User, Customer, Merchant, Order, Score, Plan, ScoringEvent, Product, Review, AuditLog].map((model) =>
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
    const legacyOrder = await Order.create({
      customerId: legacyCustomer._id,
      merchantId: "demo-store",
      items: [{ productId: "prod-book-1", name: "Book", price: 299, qty: 1 }],
      amount: 299,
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
    expect(String((await Order.findById(legacyOrder._id)).merchantId)).to.equal(String(merchant._id));
    expect(await migrateAccountLinks()).to.deep.equal({
      customersLinked: 0,
      merchantsLinked: 0,
      defaultStoreAssigned: 0,
    });
  });

  it("restricts merchant path access to the matching merchant identity", async () => {
    const merchant = await createMerchant();
    const customer = await createCustomer();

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

  it("prevents customers from reading another customer’s installment resources", async () => {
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
    const order = await Order.create({
      customerId: owner.customer._id,
      merchantId: "demo-store",
      items: [{ productId: "prod-book-1", name: "Book", price: 299, qty: 1 }],
      amount: 299,
    });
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
    const order = await Order.create({
      customerId: account.customer._id,
      merchantId: "demo-store",
      items: [{ productId: "prod-book-1", name: "Book", price: 299, qty: 1 }],
      amount: 299,
    });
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
    const order = await Order.create({
      customerId: owner.customer._id,
      merchantId: String(merchant.merchant._id),
      items: [{ productId: "prod-book-1", name: "Book", price: 299, qty: 1 }],
      amount: 299,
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
    const rejected = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${lowScoreCustomer.token}`)
      .send({
        items: [{ productId: "prod-elec-1", name: "Cheap item", price: 1, qty: 1 }],
        amount: 1,
        paymentOption: "installment",
      });
    expect(rejected.status).to.equal(403);
    expect(await Order.countDocuments()).to.equal(0);

    const store = await createMerchant();
    const eligibleCustomer = await createCustomer({ score: 80 });
    const created = await request(app)
      .post("/api/orders")
      .set("Authorization", `Bearer ${eligibleCustomer.token}`)
      .send({
        items: [{ productId: "prod-elec-1", name: "Forged name", price: 1, qty: 2 }],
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
          items: [{ productId: "prod-book-1", name: "Forged", price: 1, qty: 2 }],
        },
        paymentOption: "pay_later",
        payLaterDays: 15,
      });

    expect(response.status).to.equal(200);
    expect(response.body.plan).to.include({ type: "pay_later", total: 598, dueDays: 15 });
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
      .send({ items: [{ productId: String(product._id), qty: 2 }], paymentOption: "pay_now" });
    const orderId = checkout.body.order._id;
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
    const { seedMarketplace } = require("../scripts/seedMarketplace");
    const seeded = await seedMarketplace();
    const repeated = await seedMarketplace();

    expect(seeded).to.include({ merchants: 4, customers: 3, products: 42 });
    expect(repeated).to.include({ merchants: 4, customers: 3, products: 42 });
    expect(await Merchant.countDocuments({ status: "approved" })).to.equal(4);
    expect(await Product.countDocuments({ status: "active" })).to.equal(42);
    expect(await Customer.countDocuments()).to.equal(3);
    expect(await Review.countDocuments({ verifiedPurchase: true })).to.equal(3);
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
});
