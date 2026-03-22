const { validationResult } = require('express-validator');
const { AppError } = require('./errorHandler');

function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return next(
      new AppError('Validation failed.', 422, 'VALIDATION_ERROR', result.array())
    );
  }
  next();
}

module.exports = { validateRequest };
