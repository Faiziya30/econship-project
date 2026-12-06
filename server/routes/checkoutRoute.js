const express = require("express");
const auth = require("../middleware/auth-middleware");
const asyncHandler = require("../middleware/asyncHandler");
const { validate } = require("../middleware/validate");
const { realtimeSchema } = require("../validators/scoreValidators");
const { checkoutSchema } = require("../validators/checkoutValidators");
const controller = require("../controllers/checkout-controller");

const router = express.Router();

router.post(
  "/preview",
  auth("customer"),
  validate(realtimeSchema),
  asyncHandler(controller.preview)
);
router.post("/", auth("customer"), validate(checkoutSchema), asyncHandler(controller.create));

module.exports = router;