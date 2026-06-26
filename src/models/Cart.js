const mongoose = require('mongoose');

const CartItemSchema = new mongoose.Schema({
  productId: {
    type: String,
    required: [true, 'Product ID is required'],
    trim: true
  },
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true
  },
  category: {
    type: String,
    required: [true, 'Product category is required'],
    trim: true
  },
  price: {
    type: Number,
    required: [true, 'Product price is required'],
    min: [0, 'Price cannot be negative']
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    min: [1, 'Quantity must be at least 1'],
    validate: {
      validator: Number.isInteger,
      message: 'Quantity must be an integer'
    }
  }
}, { _id: false });

const CartSchema = new mongoose.Schema({
  userId: {
    type: String,
    required: [true, 'User/Tenant ID is required'],
    index: true,
    unique: true,
    trim: true
  },
  items: [CartItemSchema],
  status: {
    type: String,
    enum: ['active', 'completed'],
    default: 'active'
  },
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 } // MongoDB TTL index to delete document when expiresAt matches current time
  }
}, {
  timestamps: true
});

// Helper method to check if the cart is active
CartSchema.methods.isActive = function() {
  return this.status === 'active';
};

module.exports = mongoose.model('Cart', CartSchema);
