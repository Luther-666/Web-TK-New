const AppError = require('../utils/AppError');

const REQUEST_PARTS = ['params', 'query', 'body'];

function formatZodIssues(issues, fallbackField) {
  return issues.map((issue) => ({
    field: issue.path && issue.path.length > 0 ? issue.path.join('.') : fallbackField,
    message: issue.message
  }));
}

function validate(schemas = {}) {
  return function validateMiddleware(req, res, next) {
    const errors = [];

    for (const part of REQUEST_PARTS) {
      const schema = schemas[part];
      if (!schema || typeof schema.safeParse !== 'function') {
        continue;
      }

      const rawValue = req[part] === undefined ? {} : req[part];
      const result = schema.safeParse(rawValue);

      if (result.success) {
        req[part] = result.data;
      } else {
        errors.push(...formatZodIssues(result.error.issues, part));
      }
    }

    if (errors.length > 0) {
      return next(new AppError(400, 'Data yang dikirim tidak valid.', errors));
    }

    return next();
  };
}

module.exports = {
  validate
};
