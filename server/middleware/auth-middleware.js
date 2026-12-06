// middleware/auth-middleware.js
const jwt = require("jsonwebtoken");
const logger = require('./logger');
const { JWT_SECRET } = require("../config/constants");

function auth(requiredRole) {
  return async (req, res, next) => {
    const header =
      req.headers.authorization ||
      req.headers["x-access-token"] ||
      req.headers["authorization"];
    if (!header) return res.status(401).json({ message: "Missing token" });

    let token = header;
    if (typeof header === "string" && header.startsWith("Bearer ")) {
      token = header.split(" ")[1];
    }

    if (!token) return res.status(401).json({ message: "Missing token" });

    try {
      const payload = jwt.verify(token, JWT_SECRET);
      req.user = payload; // userId, role, customerId
      if (payload.userId) {
        const User = require("../models/User");
        const account = await User.findById(payload.userId).select("isActive").lean();
        if (account && account.isActive === false) return res.status(403).json({ message: "Account suspended" });
      }
      if (requiredRole && req.user.role !== requiredRole) {
        return res.status(403).json({ message: "Forbidden" });
      }
      next();
    } catch (err) {
      if (err.name !== "JsonWebTokenError" && err.name !== "TokenExpiredError" && err.name !== "NotBeforeError") return next(err);
      logger.warn({ err: err.message }, 'auth error');
      return res.status(401).json({ message: "Invalid token" });
    }
  };
}

module.exports = auth;
