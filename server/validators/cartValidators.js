const Joi = require("joi");

const cartBody = {
  body: Joi.object({
    items: Joi.array().items(Joi.object({
      productId: Joi.string().hex().length(24).required(),
      qty: Joi.number().integer().min(1).max(99).required(),
    })).max(100).required(),
  }),
};

module.exports = { cartBody };