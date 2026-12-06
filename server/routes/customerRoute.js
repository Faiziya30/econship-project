const express = require("express");
const {
  getProfile,
  updateBooster,
  getScoreDetails,
  getInstallments,
  markNotificationRead
} = require("../controllers/customer-controller");
const auth = require("../middleware/auth-middleware");
const { validate } = require('../middleware/validate');
const { updateBoosterSchema, markNotificationReadSchema, getInstallmentsSchema } = require('../validators/customerValidators');
const asyncHandler = require("../middleware/asyncHandler");

const router = express.Router();

router.get("/:id/profile", auth(), asyncHandler(getProfile));
router.get("/:id/score", auth(), asyncHandler(getScoreDetails));
router.get("/:id/installments", auth(), validate(getInstallmentsSchema), asyncHandler(getInstallments));
router.post("/:id/score", auth(), asyncHandler(getScoreDetails));
// router.get("/:id/scores", auth(), getScoreHistory);
// router.get("/:id/orders", auth(), getOrders);
// router.get("/:id/notifications", auth(), getNotifications);
router.post(
  "/:id/notifications/:notificationId/read",
  auth(),
  validate(markNotificationReadSchema),
  asyncHandler(markNotificationRead)
);
// router.get("/:id/installments", auth(), getInstallments);
router.post("/:id/boosters", auth(), validate(updateBoosterSchema), asyncHandler(updateBooster));

module.exports = router;
