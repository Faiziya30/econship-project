const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth-middleware");
const authorizeMerchantParam = require("../middleware/authorizeMerchantParam");

const {
  getDashboard,
  getCustomers,
  getCustomerDetail,
  performAction,
  getSuspiciousActivity,
  notifyCustomer,
} = require("../controllers/merchant-controller");
const { validate } = require('../middleware/validate');
const { performActionSchema, notifySchema } = require('../validators/merchantValidators');
const asyncHandler = require("../middleware/asyncHandler");
const productController = require("../controllers/product-controller");

// Secure merchant endpoints: require authentication for merchant-related data.
// Dashboard and customers listing should be authenticated to avoid data leak.
router.get("/store/:slug", asyncHandler(productController.getStore));
router.get('/:merchantId/dashboard', auth(), authorizeMerchantParam, asyncHandler(getDashboard));

router.get('/:merchantId/customers', auth(), authorizeMerchantParam, asyncHandler(getCustomers));

router.get(
  '/:merchantId/customers/:customerId/detail',
  auth(),
  authorizeMerchantParam,
  asyncHandler(getCustomerDetail)
);

router.post('/:merchantId/customers/:customerId/action', auth(), authorizeMerchantParam, validate(performActionSchema), asyncHandler(performAction));

router.get('/:merchantId/suspicious', auth(), authorizeMerchantParam, asyncHandler(getSuspiciousActivity));
router.post('/:merchantId/customers/:customerId/notify', auth(), authorizeMerchantParam, validate(notifySchema), asyncHandler(notifyCustomer));

// NOTE: removed debug endpoint that exposed raw orders. Keep debug-only helpers
// out of production routes or guarded by environment checks.

module.exports = router;
