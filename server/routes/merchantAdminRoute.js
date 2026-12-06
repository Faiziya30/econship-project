// routes/merchantAdmin.js
const express = require("express");
const router = express.Router();
const requireMerchant = require("../middleware/requireMerchant");
const controller = require("../controllers/merchantAdmin-controller");
const { validate } = require("../middleware/validate");
const { merchantThresholdSchema } = require("../validators/adminValidators");
const { creditPolicySchema, merchantCustomerProfileSchema } = require("../validators/merchantValidators");
const asyncHandler = require("../middleware/asyncHandler");
const orderController = require("../controllers/merchant-order-controller");

// Merchant only endpoints
router.use(requireMerchant);

// set merchant threshold
router.post("/threshold", validate(merchantThresholdSchema), asyncHandler(controller.setThreshold));
router.get("/policy", asyncHandler(controller.getPolicy));
router.put("/policy", validate(creditPolicySchema), asyncHandler(controller.updatePolicy));
router.post("/policy/simulate", validate(creditPolicySchema), asyncHandler(controller.simulatePolicy));
router.get("/payouts", asyncHandler(controller.getPayouts));
router.get("/payouts/export", asyncHandler(controller.exportPayouts));
router.get("/analytics", asyncHandler(controller.getAnalytics));

// list customers (masked PII) with lastScore and flags
router.get("/customers", asyncHandler(controller.listCustomers));

// view single customer risk summary (masked)
router.get("/customers/:customerId", asyncHandler(controller.getCustomerSummary));
router.patch("/customers/:customerId/profile", validate(merchantCustomerProfileSchema), asyncHandler(controller.updateCustomerProfile));
router.get("/orders", asyncHandler(orderController.listOrders));
router.get("/orders/:id", asyncHandler(orderController.getOrderDetail));
router.post("/orders/:id/:action", asyncHandler(orderController.transition));

module.exports = router;
