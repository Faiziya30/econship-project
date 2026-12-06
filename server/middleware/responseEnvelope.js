function responseCode(status) {
  const codes = {
    200: "OK",
    201: "CREATED",
    204: "NO_CONTENT",
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    409: "CONFLICT",
    429: "RATE_LIMITED",
  };
  return codes[status] || (status >= 500 ? "INTERNAL_SERVER_ERROR" : "REQUEST");
}

module.exports = function responseEnvelope(req, res, next) {
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    const status = res.statusCode;
    const success = status < 400 && body?.success !== false;
    const legacyFields =
      body && typeof body === "object" && !Array.isArray(body)
        ? { ...body }
        : { result: body };
    delete legacyFields.data;
    delete legacyFields.success;
    delete legacyFields.message;
    delete legacyFields.code;

    return originalJson({
      ...legacyFields,
      success,
      data:
        body?.data ??
        (success ? (Array.isArray(body) ? body : legacyFields) : null),
      message:
        body?.message ||
        (success ? "Request completed" : "Request failed"),
      code: body?.code || (!success ? "APPLICATION_ERROR" : responseCode(status)),
    });
  };
  next();
};
