const logger = require('../config/logger');

/**
 * Tenant Isolation Middleware
 * Resolves the tenant/user cart identity via the 'x-user-id' header.
 */
const authMiddleware = (req, res, next) => {
  const userId = req.headers['x-user-id'];

  if (!userId || !userId.trim()) {
    logger.warn('Access attempt blocked: Missing x-user-id header');
    return res.status(400).json({
      success: false,
      error: 'Bad Request',
      message: "The 'x-user-id' header is required to identify your cart session."
    });
  }

  // Bind the isolated user identity to the request context
  req.userId = userId.trim();
  
  next();
};

module.exports = authMiddleware;
