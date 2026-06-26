const express = require('express');
const router = express.Router();
const cartController = require('../controllers/cartController');
const authMiddleware = require('../middlewares/auth');
const { validate, itemIngestionSchema, itemUpdateSchema } = require('../middlewares/validation');

// All cart endpoints require user identification (multi-tenant session isolation)
router.use(authMiddleware);

// Get current cart
router.get('/', cartController.getCart);

// Ingest item (add or increment quantity)
router.post('/items', validate(itemIngestionSchema), cartController.addItem);

// Update item quantity directly
router.put('/items/:productId', validate(itemUpdateSchema), cartController.updateItemQuantity);

// Remove item from cart
router.delete('/items/:productId', cartController.removeItem);

// Clear the cart
router.delete('/', cartController.clearCart);

// Checkout summary with promotion campaigns
router.get('/checkout', cartController.getCheckoutSummary);

module.exports = router;
