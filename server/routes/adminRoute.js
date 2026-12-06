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

const riskLabController = require("../controllers/riskLab-controller");

router.get("/overview", auth("admin"), asyncHandler(adminController.overview));
router.get("/risk-lab/dataset", auth("admin"), asyncHandler(riskLabController.dataset));
router.get("/risk-lab/samples", auth("admin"), asyncHandler(riskLabController.samples));
router.get("/risk-lab/metrics", auth("admin"), asyncHandler(riskLabController.metrics));
router.get("/risk-lab/model-info", auth("admin"), asyncHandler(riskLabController.modelInfo));
router.get("/risk-lab/training-status", auth("admin"), asyncHandler(riskLabController.trainingStatus));
router.post("/risk-lab/train", auth("admin"), asyncHandler(riskLabController.train));
router.post("/risk-lab/predict", auth("admin"), asyncHandler(riskLabController.predict));
router.get("/users", auth("admin"), asyncHandler(adminController.listUsers));
router.patch("/users/:userId/status", auth("admin"), validate({
  params: Joi.object({ userId: Joi.string().hex().length(24).required() }),
  body: Joi.object({ action: Joi.string().valid("suspend", "reactivate").required(), reason: Joi.string().max(1000).allow("").default("") }),
}), asyncHandler(adminController.updateUserStatus));
router.get("/users/:userId", auth("admin"), asyncHandler(adminController.getUserDetail));
router.get("/merchants", auth("admin"), asyncHandler(adminController.listMerchants));
router.get("/orders", auth("admin"), asyncHandler(adminController.listOrders));
router.patch("/orders/:orderId/cancel", auth("admin"), validate({
  params: Joi.object({ orderId: Joi.string().hex().length(24).required() }),
  body: Joi.object({ note: Joi.string().min(3).max(1000).required() }),
}), asyncHandler(adminController.cancelOrder));
router.get("/risk/activities", auth("admin"), asyncHandler(adminController.listRiskActivities));
router.patch("/risk/activities/:activityId", auth("admin"), validate({
  params: Joi.object({ activityId: Joi.string().hex().length(24).required() }),
  body: Joi.object({ action: Joi.string().valid("resolve", "escalate").required(), note: Joi.string().max(1000).allow("").default("") }),
}), asyncHandler(adminController.updateRiskActivity));
router.get("/audit-logs", auth("admin"), asyncHandler(adminController.listAuditLogs));
router.get("/settings", auth("admin"), asyncHandler(adminController.getSettings));
router.put("/settings", auth("admin"), validate({
  body: Joi.object({
    creditTiers: Joi.array().items(Joi.object({ minScore: Joi.number().integer().min(0).max(100).required(), limit: Joi.number().min(0).required() })).min(1).max(20).required(),
    fees: Joi.object({ payLaterRate: Joi.number().min(0).max(100).required(), installmentRate: Joi.number().min(0).max(100).required(), lateFeeRate: Joi.number().min(0).max(100).required() }).required(),
  }),
}), asyncHandler(adminController.updateSettings));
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
