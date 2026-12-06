function validateQuery(schema) {
  return function queryValidationMiddleware(req, res, next) {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      return res.status(400).json({
        error: "Invalid query parameters.",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    // Keep validated values separate from Express's read-only req.query.
    req.validatedQuery = result.data;

    return next();
  };
}

module.exports = validateQuery;
