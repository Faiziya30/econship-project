const Joi = require('joi');

const requestReturnSchema = {
  params: Joi.object({ id: Joi.string().required() }),
  body: Joi.object({ reason: Joi.string().allow('', null).max(1000).optional(), photos: Joi.array().items(Joi.string().max(500000).pattern(/^(https?:\/\/|data:image\/(jpeg|png|webp);base64,)/i)).max(5).optional() }),
};

const idOnly = { params: Joi.object({ id: Joi.string().required() }) };

module.exports = { requestReturnSchema, idOnly };
