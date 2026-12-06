module.exports = function authorizeMerchantParam(req, res, next) {
  if (req.user?.role === "admin") return next();
  if (
    req.user?.role !== "merchant" ||
    !req.user.merchantId ||
    String(req.user.merchantId) !== String(req.params.merchantId)
  ) {
    return res.status(403).json({ message: "Merchant access denied" });
  }
  return next();
};
