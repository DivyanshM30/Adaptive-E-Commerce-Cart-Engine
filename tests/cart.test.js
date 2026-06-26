const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const Cart = require('../src/models/Cart');

describe('Adaptive E-Commerce Cart Engine API', () => {
  const tenant1 = 'test_user_1';
  const tenant2 = 'test_user_2';

  // Setup connection to a local test db or fallback
  beforeAll(async () => {
    const mongoURI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/trackzio_cart_test';
    await mongoose.connect(mongoURI);
  });

  // Cleanup collections before each test
  beforeEach(async () => {
    await Cart.deleteMany({});
  });

  // Close connection after all tests
  afterAll(async () => {
    await mongoose.connection.close();
  });

  describe('1. Tenant Isolation & Middleware', () => {
    it('should reject requests without x-user-id header', async () => {
      const res = await request(app).get('/api/cart');
      expect(res.statusCode).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('x-user-id');
    });

    it('should allow valid x-user-id header and return empty cart', async () => {
      const res = await request(app).get('/api/cart').set('x-user-id', tenant1);
      expect(res.statusCode).toBe(200);
      expect(res.body.data.items).toEqual([]);
      expect(res.body.data.userId).toBe(tenant1);
    });
  });

  describe('2. Item Ingestion & Validation', () => {
    it('should reject invalid item payload (negative price/quantity)', async () => {
      const res = await request(app)
        .post('/api/cart/items')
        .set('x-user-id', tenant1)
        .send({
          productId: 'prod_1',
          name: 'Invalid Item',
          category: 'Test',
          price: -50,
          quantity: 0
        });
      
      expect(res.statusCode).toBe(400);
      expect(res.body.error).toBe('Validation Error');
      // Should contain field level errors for price and quantity
      const errorFields = res.body.details.map(d => d.field);
      expect(errorFields).toContain('price');
      expect(errorFields).toContain('quantity');
    });

    it('should successfully add a valid item to the cart', async () => {
      const res = await request(app)
        .post('/api/cart/items')
        .set('x-user-id', tenant1)
        .send({
          productId: 'prod_valid',
          name: 'Test Product',
          category: 'Electronics',
          price: 50,
          quantity: 2
        });
      
      expect(res.statusCode).toBe(200);
      expect(res.body.data.items.length).toBe(1);
      expect(res.body.data.items[0].quantity).toBe(2);
      expect(res.body.data.expiration.secondsRemaining).toBeGreaterThan(0); // TTL works
    });
  });

  describe('3. Dynamic Campaign Pricing Engine', () => {
    it('should apply 10% bulk discount to single item if quantity >= 5', async () => {
      // Ingest bulk items
      await request(app).post('/api/cart/items').set('x-user-id', tenant1).send({
        productId: 'prod_bulk', name: 'Bulk item', category: 'General', price: 10, quantity: 5
      }); // Subtotal original = 50. Bulk discount applied = 10% off $10 -> $9 * 5 = $45.

      const res = await request(app).get('/api/cart/checkout').set('x-user-id', tenant1);
      const checkout = res.body.data.checkout;

      expect(checkout.originalSubtotal).toBe(50);
      expect(checkout.subtotalAfterItemDiscounts).toBe(45);
      expect(checkout.itemDiscounts.length).toBe(1);
      expect(checkout.itemDiscounts[0].savings).toBe(5);
      expect(checkout.finalTotal).toBe(45);
    });

    it('should apply Gold value tier (20%) and Free Gift when subtotal >= $500', async () => {
      await request(app).post('/api/cart/items').set('x-user-id', tenant2).send({
        productId: 'prod_expensive', name: 'MacBook', category: 'Laptops', price: 1000, quantity: 1
      });

      const res = await request(app).get('/api/cart/checkout').set('x-user-id', tenant2);
      const checkout = res.body.data.checkout;

      // Subtotal = 1000. Gold Tier savings = 200. Total = 800.
      expect(checkout.originalSubtotal).toBe(1000);
      expect(checkout.totalDiscounts).toBe(200);
      expect(checkout.finalTotal).toBe(800);
      
      // Check Free Gift
      expect(checkout.freeGiftAdded).toBe(true);
      expect(checkout.giftItem.productId).toBe('gift_mystery_box');
      
      // Check Applied Campaigns array
      expect(checkout.appliedCampaigns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ campaignName: 'Gold Value Tier (20% Off)' })
        ])
      );
    });

    it('should apply Category Diversity Reward flat discount when 3 distinct categories present', async () => {
      // Add items from 3 categories
      await request(app).post('/api/cart/items').set('x-user-id', tenant1).send({
        productId: 'p1', name: 'A', category: 'Cat1', price: 20, quantity: 1
      });
      await request(app).post('/api/cart/items').set('x-user-id', tenant1).send({
        productId: 'p2', name: 'B', category: 'Cat2', price: 20, quantity: 1
      });
      await request(app).post('/api/cart/items').set('x-user-id', tenant1).send({
        productId: 'p3', name: 'C', category: 'Cat3', price: 20, quantity: 1
      });

      // Subtotal = 60. Diversity Reward = $15. No value tier reached (needs 100).
      const res = await request(app).get('/api/cart/checkout').set('x-user-id', tenant1);
      const checkout = res.body.data.checkout;

      expect(checkout.originalSubtotal).toBe(60);
      expect(checkout.appliedCampaigns).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ type: 'flat', value: 15, savings: 15 })
        ])
      );
      expect(checkout.finalTotal).toBe(45);
    });
  });

});
