const express = require("express");
const { login, signUp } = require("../controllers/auth-controller");
const { validate } = require("../middleware/validate");
const { signupSchema, loginSchema } = require("../validators/authValidators");
const asyncHandler = require("../middleware/asyncHandler");
const router = express.Router();

router.post("/signup", validate(signupSchema), asyncHandler(signUp));
router.post("/login", validate(loginSchema), asyncHandler(login));

module.exports = router;
