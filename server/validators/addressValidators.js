const Joi = require("joi");

const addressFields = {
  label: Joi.string().trim().max(40).default("Home"),
  recipient: Joi.string().trim().min(2).max(120).required(),
  phone: Joi.string().pattern(/^\+?\d{10,13}$/).required(),
  line1: Joi.string().trim().min(3).max(200).required(),
  line2: Joi.string().trim().allow("").max(200).default(""),
  city: Joi.string().trim().min(2).max(100).required(),
  state: Joi.string().trim().min(2).max(100).required(),
  postalCode: Joi.string().pattern(/^\d{6}$/).required(),
  isDefault: Joi.boolean().default(false),
};

module.exports = {
  createAddressSchema: { body: Joi.object(addressFields) },
  updateAddressSchema: {
    params: Joi.object({ id: Joi.string().hex().length(24).required() }),
    body: Joi.object(addressFields).fork(Object.keys(addressFields), (field) => field.optional()).min(1),
  },
  addressIdSchema: { params: Joi.object({ id: Joi.string().hex().length(24).required() }) },
};