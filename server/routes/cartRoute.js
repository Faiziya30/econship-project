const express = require("express");
const auth = require("../middleware/auth-middleware");
const asyncHandler = require("../middleware/asyncHandler");
const { validate } = require("../middleware/validate");
const { cartBody } = require("../validators/cartValidators");
const controller = require("../controllers/cart-controller");

const router = express.Router();

router.use(auth("customer"));
router.get("/", asyncHandler(controller.getMine));
router.put("/", validate(cartBody), asyncHandler(controller.replaceMine));
router.post("/merge", validate(cartBody), asyncHandler(controller.mergeMine));

module.exports = router;