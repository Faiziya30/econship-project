require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const rateLimit = require("express-rate-limit");
const http = require("http");
const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const connectToDB = require("./db");
const { generateChatReply } = require("./lib/chatBot");
const logger = require("./middleware/logger");
const auth = require("./middleware/auth-middleware");
const requestContext = require("./middleware/requestContext");
const responseEnvelope = require("./middleware/responseEnvelope");
const { notFoundHandler, errorHandler } = require("./middleware/errorHandler");
const { validateEnvironment } = require("./config/validateEnvironment");
const { JWT_SECRET } = require("./config/constants");
const openApiDocument = require("./openapi.json");

const app = express();
const allowedOrigins = (
  process.env.CLIENT_URLS ||
  process.env.CLIENT_URL ||
  "http://localhost:4200,http://127.0.0.1:4200,http://localhost:5173,http://127.0.0.1:5173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
const corsOptions = {
  origin: allowedOrigins,
  credentials: true,
};

app.use(helmet());
app.use(cors(corsOptions));
app.use(compression());
app.use(requestContext);
app.use(express.json({ limit: "1mb" }));
app.use(responseEnvelope);
app.get("/api/openapi.json", (req, res) => res.json(openApiDocument));
app.get("/api/docs", (req, res) => {
  res.type("html").send(`<!doctype html><html><head><meta charset="utf-8"><title>TradeTrust API Docs</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css"></head><body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'/api/openapi.json',dom_id:'#swagger-ui',deepLinking:true})</script></body></html>`);
});

const customerRoutes = require("./routes/customerRoute");
const authRoutes = require("./routes/authRoute");
const orderRoutes = require("./routes/orderRoute");
const checkoutRoutes = require("./routes/checkoutRoute");
const addressRoutes = require("./routes/addressRoute");
const paymentRoutes = require("./routes/paymentRoute");
const cartRoutes = require("./routes/cartRoute");
const boostRoutes = require("./routes/boostRoute");
const merchantRoutes = require("./routes/merchantRoute");
const orderStatusRoutes = require("./routes/orderStatusRoute");
const installmentRoutes = require("./routes/installmentRoute");
const adminRoute = require("./routes/adminRoute");
const merchantAdmin = require("./routes/merchantAdminRoute");
const scoreRoutes = require("./routes/scoreRoute");
const returnRoutes = require("./routes/returnRoute");
const productRoutes = require("./routes/productRoute");
const merchantProductRoutes = require("./routes/merchantProductRoute");
const demoRoutes = require("./routes/demoRoute");
const marketplaceFeatureRoutes = require("./routes/marketplaceFeaturesRoute");

app.get("/api/health", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) throw new Error("MongoDB is disconnected");
    await mongoose.connection.db.admin().ping();
    res.json({
      success: true,
      data: { status: "ok", mongo: "connected" },
      message: "TradeTrust is healthy",
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      data: { status: "degraded", mongo: "disconnected" },
      message: "MongoDB is unavailable",
      code: "HEALTH_CHECK_FAILED",
    });
  }
});

app.use("/api", marketplaceFeatureRoutes);
app.use("/api/products", productRoutes);
app.use("/api/merchant/products", merchantProductRoutes);
app.use(
  "/api/auth",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) =>
      res.status(429).json({ message: "Too many authentication requests. Try again later." }),
  }),
  authRoutes
);
app.use("/api/customers", customerRoutes);
app.use("/api/checkout", checkoutRoutes);
app.use("/api/addresses", addressRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", returnRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/boosts", boostRoutes);
app.use("/api/merchants", merchantRoutes);
app.use("/api/order-status", orderStatusRoutes);
app.use("/api/installments", installmentRoutes);
app.use("/api/admin", adminRoute);
app.use("/api/merchant", auth(), merchantAdmin);
app.use("/api/score", scoreRoutes);
app.use("/api/demo", demoRoutes);

if (process.env.NODE_ENV === "development") {
  app.post("/dev/reset-db", async (req, res, next) => {
    try {
      const collections = await mongoose.connection.db.listCollections().toArray();
      const keep = ["users", "customers", "merchants"];
      for (const collection of collections) {
        if (!keep.includes(collection.name)) {
          await mongoose.connection.dropCollection(collection.name);
        }
      }
      return res.json({ message: "Database reset except users, customers, and merchants" });
    } catch (error) {
      return next(error);
    }
  });

  app.post("/seed", async (req, res, next) => {
    try {
      const User = require("./models/User");
      const Customer = require("./models/Customer");
      const Score = require("./models/Score");
      const { calculateScore } = require("./lib/scoringEngine");
      const email = String(req.body?.email || `dev+${Date.now()}@example.com`).trim().toLowerCase();
      const name = req.body?.name || "Dev Customer";
      const password = req.body?.password || "password123";
      if (String(password).length < 8) {
        return res.status(400).json({ message: "Password must be at least 8 characters" });
      }

      const existing = await User.findOne({ email });
      if (existing) return res.json({ message: "User exists", user: { id: existing._id, email } });

      const user = new User({ name, email, role: "customer" });
      await user.setPassword(password);
      await user.save();
      const customer = await Customer.create({ userId: user._id, name, email });
      const score = calculateScore(customer.toObject(), []);
      await Score.create({
        customerId: customer._id,
        score: score.score,
        level: score.level,
        eventType: "signup",
        reasons: ["New customer account created"],
      });
      return res.status(201).json({ user: { _id: user._id, email }, customer });
    } catch (error) {
      return next(error);
    }
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

const server = http.createServer(app);
const io = new Server(server, { cors: corsOptions });
app.set("io", io);
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error("Unauthorized"));
  try {
    socket.user = jwt.verify(token, JWT_SECRET);
    return next();
  } catch {
    return next(new Error("Unauthorized"));
  }
});

io.on("connection", (socket) => {
  if (socket.user.userId) socket.join(`user:${socket.user.userId}`);
  if (socket.user.customerId) socket.join(`user:${socket.user.customerId}`);
  if (socket.user.merchantId) socket.join(`merchant:${socket.user.merchantId}`);
  logger.info({ socketId: socket.id }, "Socket connected");
  socket.on("chat:message", async (payload = {}) => {
    const prompt = payload.prompt || "";
    const requestedCustomerId =
      socket.user.role === "customer" ? socket.user.customerId : payload.customerId;
    if (!requestedCustomerId) {
      socket.emit("chat:error", {
        message: "Please choose a customer profile before asking about credit history.",
      });
      app.set("io", io);
      return;
    }
    try {
      const reply = await generateChatReply(requestedCustomerId, prompt);
      socket.emit("chat:reply", {
        ...reply,
        customerId: requestedCustomerId,
        ts: Date.now(),
      });
    } catch (error) {
      logger.error({ err: error, userId: socket.user.userId }, "chat:message error");
      socket.emit("chat:error", {
        message: "I couldn't retrieve your data. Try again shortly.",
      });
    }
  });
  socket.on("disconnect", () => logger.info({ socketId: socket.id }, "Socket disconnected"));
});

let scoringWorker;
let reminderScheduler;
let shutdownPromise;

async function startServer() {
  validateEnvironment();
  await connectToDB();

  scoringWorker = require("./lib/scoringWorker");
  reminderScheduler = require("./lib/reminderScheduler");
  scoringWorker.start();
  reminderScheduler.start?.(1000 * 60 * 10);

  const port = Number(process.env.PORT || 5000);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, () => {
      server.removeListener("error", reject);
      logger.info({ port }, "Server running");
      resolve();
    });
  });
}

async function shutdown(signal = "shutdown") {
  if (shutdownPromise) return shutdownPromise;
  shutdownPromise = (async () => {
    logger.info({ signal }, "Graceful shutdown started");
    await Promise.all([
      scoringWorker?.stop?.(),
      reminderScheduler?.stop?.(),
    ]);
    await new Promise((resolve) => io.close(resolve));
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
    logger.info("Graceful shutdown complete");
  })();
  return shutdownPromise;
}

if (require.main === module) {
  let shuttingDown = false;
  startServer().then(() => {
    for (const signal of ["SIGINT", "SIGTERM"]) {
      process.once(signal, () => {
        if (shuttingDown) return;
        shuttingDown = true;
        shutdown(signal).catch((error) => {
          logger.error({ err: error, signal }, "Graceful shutdown failed");
          process.exitCode = 1;
        });
      });
    }
  }).catch((error) => {
    logger.fatal({ err: error }, "Failed to start server");
    process.exitCode = 1;
  });
}

module.exports = { app, server, io, startServer, shutdown };
