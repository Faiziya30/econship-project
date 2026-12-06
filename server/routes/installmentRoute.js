// routes/installmentRoute.js
const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth-middleware");
const { payInstallment } = require("../controllers/installment-controller");
const { validate } = require('../middleware/validate');
const { payInstallmentSchema } = require('../validators/installmentValidators');
const asyncHandler = require("../middleware/asyncHandler");

// POST /api/installments/:planId/pay  (customer)
router.post("/:planId/pay", auth("customer"), validate(payInstallmentSchema), asyncHandler(payInstallment));

module.exports = router;
