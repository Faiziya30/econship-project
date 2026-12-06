const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth-middleware");
const asyncHandler = require("../middleware/asyncHandler");
const products = require("../controllers/merchant-product-controller");

router.use(auth("merchant"));
router.get("/", asyncHandler(products.listMine));
router.post("/", asyncHandler(products.create));
router.get("/low-stock", asyncHandler(products.lowStock));
router.post("/bulk-status", asyncHandler(products.bulkStatus));
router.patch("/:id/stock", asyncHandler(products.adjustStock));
router.patch("/:id", asyncHandler(products.update));
router.delete("/:id", asyncHandler(products.remove));

module.exports = router;
