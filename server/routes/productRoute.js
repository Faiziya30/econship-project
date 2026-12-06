const express = require("express");
const router = express.Router();
const asyncHandler = require("../middleware/asyncHandler");
const controller = require("../controllers/product-controller");

router.get("/", asyncHandler(controller.listProducts));
router.get("/categories", asyncHandler(controller.getCategories));
router.get("/:id/reviews", asyncHandler(controller.getProductReviews));
router.get("/:slug", asyncHandler(controller.getProduct));

module.exports = router;
