const express = require("express");
const asyncHandler = require("../middleware/asyncHandler");
const demo = require("../controllers/demo-controller");
const auth = require("../middleware/auth-middleware");

const router = express.Router();

router.get("/status", asyncHandler(demo.status));
router.post("/reset", auth("admin"), asyncHandler(demo.reset));
router.post("/advance-time", auth("admin"), asyncHandler(demo.advanceTime));
router.post("/switch-persona", auth("admin"), asyncHandler(demo.switchPersona));

module.exports = router;
