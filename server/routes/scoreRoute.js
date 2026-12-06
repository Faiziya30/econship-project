const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth-middleware");
const { realtimeScore } = require("../controllers/score-controller");
const ScoringEvent = require("../models/ScoringEvent");
const { validate } = require("../middleware/validate");
const { realtimeSchema } = require("../validators/scoreValidators");
const asyncHandler = require("../middleware/asyncHandler");

router.get("/ping", (req, res) => res.json({ ok: true }));
router.post("/realtime", auth("customer"), validate(realtimeSchema), asyncHandler(realtimeScore));

router.get(
  "/events",
  auth(),
  asyncHandler(async (req, res) => {
    const requestedCustomerId = req.query.customerId;
    if (req.user.role !== "customer" && req.user.role !== "admin") {
      return res.status(403).json({ message: "Score events access denied" });
    }
    if (
      req.user.role === "customer" &&
      requestedCustomerId &&
      String(requestedCustomerId) !== String(req.user.customerId)
    ) {
      return res.status(403).json({ message: "Score events access denied" });
    }
    const customerId =
      req.user.role === "customer" ? req.user.customerId : requestedCustomerId;
    if (!customerId) return res.status(400).json({ message: "customerId missing" });

    const events = await ScoringEvent.find({ customerId })
      .sort({ createdAt: 1 })
      .lean();
    return res.json({ count: events.length, events });
  })
);

module.exports = router;
