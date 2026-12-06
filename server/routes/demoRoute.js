const express = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const demo = require("../controllers/demo-controller");

const router = express.Router();

router.get("/status", asyncHandler(demo.status));
router.post("/reset", asyncHandler(demo.reset));
router.post("/advance-time", asyncHandler(demo.advanceTime));
router.post("/switch-persona", asyncHandler(demo.switchPersona));

module.exports = router;
