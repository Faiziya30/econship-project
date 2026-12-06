const Joi = require("joi");

const address = Joi.object({
  label: Joi.string().trim().max(40).default("Home"),
  recipient: Joi.string().trim().min(2).max(120).required(),
  phone: Joi.string().pattern(/^\+?\d{10,13}$/).required(),
  line1: Joi.string().trim().min(3).max(200).required(),
  line2: Joi.string().trim().allow("").max(200).default(""),
  city: Joi.string().trim().min(2).max(100).required(),
  state: Joi.string().trim().min(2).max(100).required(),
  postalCode: Joi.string().pattern(/^\d{6}$/).required(),
});

module.exports = {
  checkoutSchema: {
    body: Joi.object({
      items: Joi.array().items(Joi.object({
        productId: Joi.string().required(),
        qty: Joi.number().integer().min(1).max(99).required(),
        name: Joi.string().optional(),
        price: Joi.number().min(0).optional(),
      })).min(1).required(),
      paymentOption: Joi.string().valid("pay_now", "pay_later", "installment").required(),
      installmentConfig: Joi.object({ count: Joi.number().integer().min(1).max(12) }).optional(),
      payLaterDays: Joi.number().integer().valid(15, 30, 45).optional(),
      addressId: Joi.string().hex().length(24).optional(),
      address: address.optional(),
      couponCode: Joi.string().trim().max(32).allow("").optional(),
      paymentMethod: Joi.string().valid("card", "upi", "netbanking").default("card"),
    }),
  },
  confirmPaymentSchema: {
    body: Joi.object({ cardNumber: Joi.string().pattern(/^[\d\s-]{12,24}$/).required() }),
    params: Joi.object({ id: Joi.string().hex().length(24).required() }),
  },
};