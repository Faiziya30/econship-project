const Joi = require('joi');

const realtimeSchema = {
  body: Joi.object({
    cart: Joi.object({
      items: Joi.array()
        .items(
          Joi.object({
            productId: Joi.string().required(),
            qty: Joi.number().integer().min(1).max(99).required(),
            name: Joi.string().optional(),
            price: Joi.number().min(0).optional(),
          })
        )
        .min(1)
        .required(),
      amount: Joi.number().positive().optional(),
    }).required(),
    paymentOption: Joi.string().valid('pay_now','installment','pay_later').required(),
    installmentConfig: Joi.object({
      count: Joi.number().integer().min(1).max(12),
    }).optional(),
    payLaterDays: Joi.number().integer().valid(15, 30, 45).optional(),
    couponCode: Joi.string().trim().max(32).allow("").optional(),
  }),
};

module.exports = { realtimeSchema };
