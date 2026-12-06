const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth-middleware");
const handleOrder = require("../controllers/order-controller");
const { cancelOrder } = handleOrder;
const { getCheckoutGroup } = handleOrder;
const { validate } = require("../middleware/validate");
const { createOrderSchema, orderIdOnly } = require("../validators/orderValidators");
const asyncHandler = require("../middleware/asyncHandler");

router.post("/", auth("customer"), validate(createOrderSchema), asyncHandler(handleOrder));
router.get("/checkout/:groupId", auth("customer"), asyncHandler(getCheckoutGroup));
router.get("/:id/tracking", auth("customer"), validate(orderIdOnly), asyncHandler(require("../controllers/marketplaceFeatures-controller").getTracking));
router.get("/:id/invoice", auth("customer"), validate(orderIdOnly), asyncHandler(require("../controllers/marketplaceFeatures-controller").getInvoice));
router.post("/:id/cancel", auth("customer"), validate(orderIdOnly), asyncHandler(cancelOrder));

module.exports = router;
