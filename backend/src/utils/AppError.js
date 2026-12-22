// Operational error class carrying an HTTP status code and machine-readable error code.
// Controllers/services throw AppError so errorHandler formats every failure consistently.
class AppError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

module.exports = AppError;

