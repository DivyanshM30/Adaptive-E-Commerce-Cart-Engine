const Cart = require('../models/Cart');
const { calculatePricing } = require('../utils/pricingEngine');
const logger = require('../config/logger');

// Helper to calculate new expiration date
const getExpiresAtDate = () => {
  const ttlSeconds = parseInt(process.env.CART_TTL_SECONDS) || 86400; // default 24h
  return new Date(Date.now() + ttlSeconds * 1000);
};

// Helper to format cart response with expiration countdown metadata
const formatCartResponse = (cart) => {
  if (!cart) return null;
  const secondsRemaining = Math.max(0, Math.round((cart.expiresAt.getTime() - Date.now()) / 1000));
  return {
    userId: cart.userId,
    items: cart.items,
    status: cart.status,
    createdAt: cart.createdAt,
    updatedAt: cart.updatedAt,
    expiration: {
      expiresAt: cart.expiresAt,
      secondsRemaining
    }
  };
};

/**
 * Get user's cart. Creates a mock empty cart response if no cart is active in database.
 */
exports.getCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ userId: req.userId });

    if (!cart) {
      // Return empty cart state without persisting to save DB space
      return res.status(200).json({
        success: true,
        data: {
          userId: req.userId,
          items: [],
          status: 'active',
          expiration: {
            expiresAt: null,
            secondsRemaining: null
          }
        }
      });
    }

    res.status(200).json({
      success: true,
      data: formatCartResponse(cart)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Add or increment item in user's cart (Ingestion)
 */
exports.addItem = async (req, res, next) => {
  try {
    const { productId, name, category, price, quantity } = req.body;
    let cart = await Cart.findOne({ userId: req.userId });

    const expiresAt = getExpiresAtDate();

    if (!cart) {
      // Create new cart
      cart = new Cart({
        userId: req.userId,
        items: [{ productId, name, category, price, quantity }],
        expiresAt
      });
      logger.info(`Creating new cart for user: ${req.userId}`);
    } else {
      // Update existing cart
      cart.expiresAt = expiresAt;
      const itemIndex = cart.items.findIndex(item => item.productId === productId);

      if (itemIndex > -1) {
        // Increment quantity of existing item
        cart.items[itemIndex].quantity += quantity;
        logger.info(`Incrementing quantity for item ${productId} in cart of user ${req.userId}`);
      } else {
        // Add new item to items array
        cart.items.push({ productId, name, category, price, quantity });
        logger.info(`Adding new item ${productId} to cart of user ${req.userId}`);
      }
    }

    await cart.save();
    res.status(200).json({
      success: true,
      data: formatCartResponse(cart)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Update an item's quantity directly. Removes item if quantity is set to 0.
 */
exports.updateItemQuantity = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;

    const cart = await Cart.findOne({ userId: req.userId });

    if (!cart) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: 'Cart not found for this user session.'
      });
    }

    const itemIndex = cart.items.findIndex(item => item.productId === productId);

    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: 'Item not found in your cart.'
      });
    }

    cart.expiresAt = getExpiresAtDate();

    if (quantity === 0) {
      // Remove item
      cart.items.splice(itemIndex, 1);
      logger.info(`Removing item ${productId} from cart of user ${req.userId} via set to 0`);
    } else {
      // Set exact quantity
      cart.items[itemIndex].quantity = quantity;
      logger.info(`Updating quantity for item ${productId} to ${quantity} in cart of user ${req.userId}`);
    }

    await cart.save();
    res.status(200).json({
      success: true,
      data: formatCartResponse(cart)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Remove an item from the cart
 */
exports.removeItem = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const cart = await Cart.findOne({ userId: req.userId });

    if (!cart) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: 'Cart not found for this user session.'
      });
    }

    const itemIndex = cart.items.findIndex(item => item.productId === productId);

    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        error: 'Not Found',
        message: 'Item not found in your cart.'
      });
    }

    // Remove item and update TTL
    cart.items.splice(itemIndex, 1);
    cart.expiresAt = getExpiresAtDate();
    logger.info(`Removing item ${productId} from cart of user ${req.userId}`);

    await cart.save();
    res.status(200).json({
      success: true,
      data: formatCartResponse(cart)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Clear all items in the cart
 */
exports.clearCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ userId: req.userId });

    if (!cart) {
      return res.status(200).json({
        success: true,
        message: 'Cart is already empty.'
      });
    }

    cart.items = [];
    cart.expiresAt = getExpiresAtDate();
    logger.info(`Clearing cart items for user ${req.userId}`);

    await cart.save();
    res.status(200).json({
      success: true,
      data: formatCartResponse(cart)
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Checkout Pricing Summary
 */
exports.getCheckoutSummary = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ userId: req.userId });

    if (!cart || cart.items.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          userId: req.userId,
          status: 'active',
          checkout: calculatePricing([])
        }
      });
    }

    const checkoutSummary = calculatePricing(cart.items);
    
    logger.info(`Calculating checkout summary for user ${req.userId}. Original total: $${checkoutSummary.originalSubtotal}, Discounted total: $${checkoutSummary.finalTotal}`);

    res.status(200).json({
      success: true,
      data: {
        userId: cart.userId,
        status: cart.status,
        expiresAt: cart.expiresAt,
        checkout: checkoutSummary
      }
    });
  } catch (error) {
    next(error);
  }
};
