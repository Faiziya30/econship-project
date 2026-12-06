const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth-middleware");
const handleOrder = require("../controllers/order-controller");
const { cancelOrder } = handleOrder;
const { validate } = require("../middleware/validate");
const { createOrderSchema, orderIdOnly } = require("../validators/orderValidators");
const asyncHandler = require("../middleware/asyncHandler");

router.post("/", auth("customer"), validate(createOrderSchema), asyncHandler(handleOrder));
router.post("/:id/cancel", auth("customer"), validate(orderIdOnly), asyncHandler(cancelOrder));

module.exports = router;
