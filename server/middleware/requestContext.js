const { randomUUID } = require("node:crypto");
const logger = require("./logger");

module.exports = function requestContext(req, res, next) {
  const suppliedId = req.get("x-request-id");
  req.id =
    suppliedId && /^[a-zA-Z0-9._-]{1,128}$/.test(suppliedId)
      ? suppliedId
      : randomUUID();
  req.log = logger.child({ requestId: req.id });
  res.setHeader("X-Request-ID", req.id);
  res.on("finish", () => {
    req.log.info(
      { method: req.method, path: req.originalUrl, statusCode: res.statusCode },
      "Request completed"
    );
  });
  next();
};
