const express = require("express");
const {
  getProfile,
  getCredit,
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

router.get("/me/credit", auth("customer"), asyncHandler(getCredit));
router.get("/:id/profile", auth(), asyncHandler(getProfile));
router.get("/:id/score", auth(), asyncHandler(getScoreDetails));
router.get("/:id/installments", auth(), validate(getInstallmentsSchema), asyncHandler(getInstallments));
router.post("/:id/score", auth(), asyncHandler(getScoreDetails));
// router.get("/:id/scores", auth(), getScoreHistory);
// router.get("/:id/orders", auth(), getOrders);
// router.get("/:id/notifications", auth(), getNotifications);
router.get("/:id/notifications", auth("customer"), asyncHandler(require("../controllers/customer-controller").listNotifications));
router.post("/:id/notifications/read-all", auth("customer"), asyncHandler(require("../controllers/customer-controller").markAllNotificationsRead));
router.post(
  "/:id/notifications/:notificationId/read",
  auth(),
  validate(markNotificationReadSchema),
  asyncHandler(markNotificationRead)
);
// router.get("/:id/installments", auth(), getInstallments);
router.post("/:id/boosters", auth(), validate(updateBoosterSchema), asyncHandler(updateBooster));

module.exports = router;
