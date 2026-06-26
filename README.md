# Trackzio: Adaptive E-Commerce Cart Engine

A production-ready Shopping Cart Engine microservice built with Node.js, Express, and MongoDB. This project includes a beautifully crafted Interactive Developer Dashboard serving as a visual API client.

## Table of Contents
1. [Setup Instructions](#setup-instructions)
2. [API Specifications](#api-specifications)
3. [Session Strategy (Multi-Tenant Isolation)](#session-strategy)
4. [Promotion Formulas (Dynamic Campaign Engine)](#promotion-formulas)
5. [Feature X (Production-Readiness Additions)](#feature-x)

---

## Setup Instructions

1. **Prerequisites:** 
   - Node.js (v18+)
   - MongoDB running locally on port 27017 or a valid MongoDB URI.

2. **Installation:**
   ```bash
   npm install
   ```

3. **Environment Config:**
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   *(Ensure `MONGO_URI` is pointing to your database)*

4. **Running the Application:**
   - **Development Mode:** `npm run dev`
   - **Production Mode:** `npm start`
   - **Interactive Developer Dashboard:** Once the server is running, visit `http://localhost:3000` in your web browser.

5. **Running Tests:**
   ```bash
   npm test
   ```

---

## API Specifications

All endpoints require the `x-user-id` header to isolate the tenant session context.

### 1. `GET /api/cart`
Fetches the active cart state.
- **Headers:** `x-user-id: String`
- **Response (200 OK):** Returns the cart structure including TTL expiration metadata.

### 2. `POST /api/cart/items`
Ingests an item into the cart. If the item already exists, it increments the quantity.
- **Headers:** `x-user-id: String`
- **Body:**
  ```json
  {
    "productId": "prod_1",
    "name": "Mechanical Keyboard",
    "category": "Electronics",
    "price": 99.99,
    "quantity": 1
  }
  ```
- **Response (200 OK):** Returns updated cart state.

### 3. `PUT /api/cart/items/:productId`
Explicitly sets an item's quantity. Passing `quantity: 0` removes the item.
- **Body:** `{ "quantity": 5 }`

### 4. `DELETE /api/cart/items/:productId`
Removes an item from the cart entirely.

### 5. `DELETE /api/cart`
Clears the cart completely (items array emptied).

### 6. `GET /api/cart/checkout`
Calculates the dynamic campaign-driven checkout summary.
- **Headers:** `x-user-id: String`
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "userId": "test_user",
      "checkout": {
        "originalSubtotal": 500.00,
        "subtotalAfterItemDiscounts": 450.00,
        "totalDiscounts": 140.00,
        "finalTotal": 360.00,
        "freeGiftAdded": true,
        // ... nested discount arrays
      }
    }
  }
  ```

---

## Session Strategy

### Multi-Tenant Isolation
The microservice is inherently stateless and isolated via an HTTP Header-driven approach. 
1. **Identification:** `x-user-id` is intercepted by the `authMiddleware`.
2. **Context Binding:** It injects `req.userId`, which the controller utilizes to strictly query Mongo `Cart.findOne({ userId: req.userId })`. 
3. **Rationale:** This lightweight approach removes the overhead of complex OAuth configurations for a cart service, while proving the engineering concept of data segregation and tenant boundaries.

---

## Promotion Formulas

The Tiered Campaign Pricing Engine dynamically adjusts the cart's value via three tiered strategies executed in sequential pipeline:

1. **Item Bulk Discount (Item-level):**
   - **Trigger:** Item `quantity >= 5`.
   - **Math:** Applies `10%` reduction to the specific item's unit price.
   
2. **Cart Value Tiers (Order-level):**
   - **Trigger:** Evaluated against `subtotalAfterItemDiscounts`.
   - **Math:** 
     - `>= $500` -> 20% discount
     - `>= $200` -> 15% discount
     - `>= $100` -> 10% discount 
   - **Rule:** Only the highest applicable tier is applied.

3. **Category Diversity Tier (Order-level):**
   - **Trigger:** The cart contains `3` or more distinct categories.
   - **Math:** Applies a flat `$15.00` discount (capped at a floor of $0 final total).

4. **Free Gift Injection:**
   - **Trigger:** `subtotalAfterItemDiscounts >= $150`.
   - **Math:** Programmatically injects a "Mystery Gift" into the response payload at `$0.00`.

---

## Feature X

**Feature X Details:** **Automated Cart Expiration via TTL Indexing & Defensive APIM**

### What was added?
1. **MongoDB TTL Auto-Purge:** An `expiresAt` field mapped to a MongoDB native TTL index (`{ expireAfterSeconds: 0 }`). It dynamically refreshes to `now() + 24 hours` upon every cart action.
2. **API Request Rate Limiting:** Applied `express-rate-limit` to block malicious request flooding.
3. **Defensive Headers:** Applied `helmet` to mask server origins and configure secure CSP headers.

### Why was it added? (Backend Engineering Justification)
Anonymous, stateless shopping carts inevitably result in massive database bloating, known as the "Abandoned Cart Problem." In production at scale, retaining millions of dead carts cripples read/write performance. By delegating the cleanup lifecycle to MongoDB's low-level background TTL thread, the application code doesn't require expensive Cron-jobs or memory-heavy sweepers. Combining this with rate-limiting guarantees the ingestion endpoints are hardened against bot-driven DoS attacks, turning a basic API into an enterprise-ready microservice.
