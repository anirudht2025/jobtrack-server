function validateBody(schema) {
  return function validateRequestBody(req, res, next) {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      }));

      return res.status(400).json({
        error: "Invalid request data.",
        details,
      });
    }

    req.body = result.data;
    next();
  };
}

module.exports = validateBody;
