const Joi = require("joi");

const signupSchema = {
  body: Joi.object({
    name: Joi.string().min(2).max(100).required(),
    email: Joi.string().email({ tlds: { allow: false } }).required(),
    password: Joi.string().min(8).required(),
    role: Joi.string().valid("customer", "merchant").optional(),
  }),
};

const loginSchema = {
  body: Joi.object({
    email: Joi.string().email({ tlds: { allow: false } }).required(),
    password: Joi.string().required(),
  }),
};

module.exports = { signupSchema, loginSchema };
