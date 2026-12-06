// routes/returnRoute.js
const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth-middleware");
const requireMerchant = require("../middleware/requireMerchant");
const asyncHandler = require("../middleware/asyncHandler");

const {
  requestReturn,
  approveReturn,
  rejectReturn,
  listPendingReturns,
} = require("../controllers/return-controller");

const { validate } = require('../middleware/validate');
const { requestReturnSchema, idOnly } = require('../validators/returnValidators');

// Customer: request a return
router.post("/:id/request-return", auth("customer"), validate(requestReturnSchema), asyncHandler(requestReturn));

// Admin: approve return
router.post("/:id/approve-return", auth("merchant"), requireMerchant, validate(idOnly), asyncHandler(approveReturn));

// Admin: reject return
router.post("/:id/reject-return", auth("merchant"), requireMerchant, validate(idOnly), asyncHandler(rejectReturn));

// Merchant: list pending return requests
router.get("/returns/pending", auth("merchant"), requireMerchant, asyncHandler(listPendingReturns));

module.exports = router;
