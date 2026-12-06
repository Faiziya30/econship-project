const express = require("express");
const auth = require("../middleware/auth-middleware");
const asyncHandler = require("../middleware/asyncHandler");
const { validate } = require("../middleware/validate");
const { confirmPaymentSchema } = require("../validators/checkoutValidators");
const payments = require("../controllers/payment-controller");

const router = express.Router();

router.post("/intents", auth("customer"), asyncHandler(payments.createIntent));
router.post("/:id/confirm", auth("customer"), validate(confirmPaymentSchema), asyncHandler(payments.confirm));
router.post("/webhook", auth("admin"), asyncHandler(payments.webhook));

module.exports = router;