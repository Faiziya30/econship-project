const Joi = require('joi');

const thresholdSchema = {
  params: Joi.object({ merchantId: Joi.string().required() }),
  body: Joi.object({ threshold: Joi.number().integer().min(0).max(100).required() }),
};

const merchantThresholdSchema = {
  body: Joi.object({ threshold: Joi.number().integer().min(0).max(100).required() }),
};

module.exports = { thresholdSchema, merchantThresholdSchema };
