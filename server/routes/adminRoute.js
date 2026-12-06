const express = require("express");
const router = express.Router();
const Merchant = require("../models/Merchant");
const auth = require("../middleware/auth-middleware");
const adminController = require("../controllers/admin-controller");
const { validate } = require("../middleware/validate");
const { thresholdSchema } = require("../validators/adminValidators");
const asyncHandler = require("../middleware/asyncHandler");
const Joi = require("joi");

router.post(
  "/merchant/:merchantId/threshold",
  auth("admin"),
  validate(thresholdSchema),
  asyncHandler(async (req, res) => {
    const merchant = await Merchant.findById(req.params.merchantId);
    if (!merchant) return res.status(404).json({ message: "merchant not found" });
    merchant.payLaterThreshold = req.body.threshold;
    await merchant.save();
    return res.json({
      success: true,
      merchant: { id: merchant._id, payLaterThreshold: merchant.payLaterThreshold },
    });
  })
);

router.get("/users", auth("admin"), asyncHandler(adminController.listUsers));
router.get("/users/:userId", auth("admin"), asyncHandler(adminController.getUserDetail));
router.get("/merchants", auth("admin"), asyncHandler(adminController.listMerchants));
router.patch(
  "/merchants/:merchantId/review",
  auth("admin"),
  validate({
    params: Joi.object({ merchantId: Joi.string().required() }),
    body: Joi.object({
      action: Joi.string().valid("approve", "suspend", "reject").required(),
      note: Joi.string().max(1000).allow("").default(""),
    }),
  }),
  asyncHandler(adminController.reviewMerchant)
);

module.exports = router;
