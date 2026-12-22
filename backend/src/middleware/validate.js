const AppError = require('../utils/AppError');

// Validates req.body / req.query / req.params against a Zod schema.
// Replaces the raw object with parsed data so unknown fields are rejected (400).
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid request input', details));
  }
  req[source] = result.data;
  next();
};

module.exports = validate;

