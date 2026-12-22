/**
 * Express 5 middleware validating req.body against a Zod schema.
 */
export function validateBody(schema) {
  return (req, _res, next) => {
    req.body = schema.parse(req.body ?? {});
    next();
  };
}

/**
 * Express 5 middleware validating req.params against a Zod schema.
 */
export function validateParams(schema) {
  return (req, _res, next) => {
    req.validatedParams = schema.parse(req.params ?? {});
    next();
  };
}

/**
 * Express 5 middleware validating req.query against a Zod schema.
 * Stores parsed output on req.validatedQuery because req.query is read-only in Express 5.
 */
export function validateQuery(schema) {
  return (req, _res, next) => {
    req.validatedQuery = schema.parse(req.query ?? {});
    next();
  };
}
