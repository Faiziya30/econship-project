const express = require("express");
const router = express.Router();
const auth = require("../middleware/auth-middleware");
const boostScore = require("../controllers/boost-controller");
const asyncHandler = require("../middleware/asyncHandler");

router.post("/:booster", auth("customer"), asyncHandler(boostScore));

module.exports = router;
