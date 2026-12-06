const Joi = require('joi');

const performActionSchema = {
  params: Joi.object({ merchantId: Joi.string().required(), customerId: Joi.string().required() }),
  body: Joi.object({ action: Joi.string().valid('approve','require_deposit','hold').required(), reason: Joi.string().allow('', null).optional() }),
};

const notifySchema = {
  params: Joi.object({ merchantId: Joi.string().required(), customerId: Joi.string().required() }),
  body: Joi.object({ message: Joi.string().min(1).max(2000).required() }),
};

const creditPolicyFields = {
  minScorePayLater: Joi.number().integer().min(0).max(100),
  minScoreInstallment: Joi.number().integer().min(0).max(100),
  autoAcceptAboveScore: Joi.number().integer().min(0).max(100).allow(null),
  requireDepositBelowScore: Joi.number().integer().min(0).max(100).allow(null),
  maxOrderValueForBNPL: Joi.number().min(0).max(10000000),
  payLaterEnabled: Joi.boolean(),
  installmentEnabled: Joi.boolean(),
};

const creditPolicySchema = {
  body: Joi.object(creditPolicyFields).min(1),
};

const merchantCustomerProfileSchema = {
  params: Joi.object({ customerId: Joi.string().hex().length(24).required() }),
  body: Joi.object({
    tag: Joi.string().valid("Trusted", "Watch", "Blocked"),
    notes: Joi.string().trim().max(1000).allow(""),
    blocked: Joi.boolean(),
  }).min(1),
};

module.exports = { performActionSchema, notifySchema, creditPolicySchema, merchantCustomerProfileSchema };
