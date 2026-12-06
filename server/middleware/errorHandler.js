const logger = require("./logger");

function errorCode(status) {
  const codes = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    409: "CONFLICT",
    429: "RATE_LIMITED",
  };
  return codes[status] || (status >= 500 ? "INTERNAL_SERVER_ERROR" : "REQUEST_ERROR");
}

function notFoundHandler(req, res, next) {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.status = 404;
  next(error);
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const status = Number.isInteger(error.status) ? error.status : 500;
  const message = status >= 500 ? "An unexpected server error occurred" : error.message;
  const log = req.log || logger;
  log.error({ err: error, requestId: req.id }, "Request failed");
  return res.status(status).json({
    success: false,
    data: null,
    message,
    code: error.code || errorCode(status),
  });
}

module.exports = { errorCode, notFoundHandler, errorHandler };
