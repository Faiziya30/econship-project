const Joi = require("joi");

const createOrderSchema = {
  body: Joi.object({
    items: Joi.array()
      .items(
        Joi.object({
          productId: Joi.string().required(),
          name: Joi.string().optional(),
          price: Joi.number().min(0).optional(),
          qty: Joi.number().integer().min(1).max(99).required(),
        })
      )
      .min(1)
      .required(),
    amount: Joi.number().positive().optional(),
    merchantId: Joi.string().optional(),
    paymentOption: Joi.string().valid("pay_now", "installment", "pay_later").required(),
    installmentConfig: Joi.object({ count: Joi.number().integer().min(1).max(12) }).optional(),
    payLaterDays: Joi.number().integer().optional(),
  }),
};

const orderIdOnly = {
  params: Joi.object({ id: Joi.string().required() }),
};

module.exports = { createOrderSchema, orderIdOnly };
