const express = require("express");
const auth = require("../middleware/auth-middleware");
const asyncHandler = require("../middleware/asyncHandler");
const { validate } = require("../middleware/validate");
const controller = require("../controllers/address-controller");
const { createAddressSchema, updateAddressSchema, addressIdSchema } = require("../validators/addressValidators");

const router = express.Router();

router.use(auth("customer"));
router.get("/", asyncHandler(controller.listMine));
router.post("/", validate(createAddressSchema), asyncHandler(controller.create));
router.patch("/:id", validate(updateAddressSchema), asyncHandler(controller.update));
router.delete("/:id", validate(addressIdSchema), asyncHandler(controller.remove));

module.exports = router;