// lib/scoringWorker.js
const ScoringEvent = require("../models/ScoringEvent");
const Customer = require("../models/Customer");
const Order = require("../models/Order");
const Score = require("../models/Score");
const { calculateScore } = require("./scoringEngine");
const logger = require("../middleware/logger");

let running = false;
let loopPromise = null;
let wakePoll = null;
const POLL_MS = 3000;

async function processOne(event) {
  try {
    const customer = await Customer.findById(event.customerId);
    if (!customer) throw new Error("Customer not found");

    const orders = await Order.find({ customerId: customer._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    // FIRST EVER SCORE (bootstrap)
    const hasScore = await Score.exists({ customerId: customer._id });
    if (!hasScore && orders.length === 0) {
      await Score.create({
        customerId: customer._id,
        score: 35,
        level: "Low",
        reasons: ["Initial profile created"],
        eventType: "initial",
      });

      event.processed = true;
      event.processedAt = new Date();
      await event.save();
      return;
    }

    const ruleResult = calculateScore(customer, orders);
    let finalScore = ruleResult.score;

    // event-based adjustments
    if (event.eventType === "installment_payment") {
      finalScore += event.payload?.late ? -10 : 5;
    }
    if (event.eventType === "pay_later_payment") {
      finalScore += event.payload?.late ? -20 : 8;
    }
    if (event.eventType === "order_returned") {
      finalScore -= 10;
    }

    finalScore = Math.max(0, Math.min(100, finalScore));

    const scoreDoc = await Score.create({
      customerId: customer._id,
      score: finalScore,
      level: finalScore >= 80 ? "High" : finalScore >= 50 ? "Medium" : "Low",
      reasons: ruleResult.reasons.map((r) => r.text),
      reasonsRule: ruleResult.reasons,
      eventType: event.eventType,
      meta: event.payload,
    });

    await Customer.findByIdAndUpdate(customer._id, {
      lastScore: finalScore,
      lastScoreAt: new Date(),
      lastScoreReasons: ruleResult.reasons.map((r) => r.text),
    });

    event.processed = true;
    event.processedAt = new Date();
    await event.save();

    return scoreDoc;
  } catch (err) {
    logger.error({ err }, 'processOne error');

    try {
      event.error = err.message;
      event.processed = true;
      event.processedAt = new Date();
      await event.save();
    } catch (_) {}

    return null;
  }
}

function waitForPoll() {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      wakePoll = null;
      resolve();
    }, POLL_MS);
    wakePoll = () => {
      clearTimeout(timer);
      wakePoll = null;
      resolve();
    };
  });
}

async function pollLoop() {
  while (running) {
    try {
      const event = await ScoringEvent.findOne({
        processed: false,
        error: { $exists: false },
      })
        .sort({ createdAt: 1 })
        .exec();

      if (event) {
        await processOne(event);
      } else {
        await waitForPoll();
      }
    } catch (err) {
      logger.error({ err }, 'worker loop error');
      if (running) await waitForPoll();
    }
  }
}

function start() {
  if (running) return;
  running = true;
  loopPromise = pollLoop();
  logger.info("Scoring worker started (DB poll).");
}

async function stop() {
  running = false;
  wakePoll?.();
  if (loopPromise) await loopPromise;
  loopPromise = null;
}

module.exports = { start, stop };
