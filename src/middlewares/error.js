const logger = require('../config/logger');

/**
 * Global centralized error-handling middleware
 */
const errorHandler = (err, req, res, next) => {
  logger.error(`Error: ${err.message}`, {
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip
  });

  const statusCode = err.statusCode || 500;
  const statusMessage = err.statusMessage || 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    error: statusMessage,
    message: process.env.NODE_ENV === 'production' && statusCode === 500
      ? 'An unexpected database or server error occurred.'
      : err.message
  });
};

module.exports = errorHandler;
