// routes/merchantAdmin.js
const express = require("express");
const router = express.Router();
const requireMerchant = require("../middleware/requireMerchant");
const controller = require("../controllers/merchantAdmin-controller");
const { validate } = require("../middleware/validate");
const { merchantThresholdSchema } = require("../validators/adminValidators");
const asyncHandler = require("../middleware/asyncHandler");
const orderController = require("../controllers/merchant-order-controller");

// Merchant only endpoints
router.use(requireMerchant);

// set merchant threshold
router.post("/threshold", validate(merchantThresholdSchema), asyncHandler(controller.setThreshold));

// list customers (masked PII) with lastScore and flags
router.get("/customers", asyncHandler(controller.listCustomers));

// view single customer risk summary (masked)
router.get("/customers/:customerId", asyncHandler(controller.getCustomerSummary));
router.get("/orders", asyncHandler(orderController.listOrders));
router.post("/orders/:id/:action", asyncHandler(orderController.transition));

module.exports = router;
