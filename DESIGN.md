# Architectural Design Document (DESIGN.md)

This document outlines the architectural choices, schema trade-offs, validation mechanics, and edge cases handled in the Adaptive E-Commerce Cart Engine.

## Architecture & Separation of Concerns

The application uses an MVC (Model-View-Controller) structure optimized for API-first microservices:

1. **Routing Layer (`src/routes`)**: Strictly maps HTTP verbs and paths to designated controllers.
2. **Controller Layer (`src/controllers`)**: Manages the HTTP request/response cycle, orchestrates database interactions, and executes payload mapping.
3. **Data Model Layer (`src/models`)**: Handles Mongoose schema definitions, constraints, and TTL indexes.
4. **Utility/Business Logic Layer (`src/utils`)**: Contains the `pricingEngine.js`. By separating the promotional logic into a pure JavaScript function, we guarantee that pricing algorithms can be unit tested without requiring database mocks or Express contexts.
5. **Middleware Layer (`src/middlewares`)**: Handles horizontal cross-cutting concerns like Auth Isolation, Payload Validation (Zod), and Global Error Handling.

## Schema Decisions & Trade-Offs

### 1. Document Structure (Denormalization vs. Referencing)
- **Decision:** The `Cart` schema embeds `items` as an array of subdocuments containing copies of product attributes (`price`, `name`, `category`), rather than storing `product_id` references pointing to an external Product collection.
- **Trade-Off Justification:** In an e-commerce checkout context, preserving historical pricing state is critical. If a product's global price changes in the DB, a user's active cart should structurally lock in the price they originally queried (or handle sync deliberately). Embedding provides faster read throughput on checkout without expensive `$lookup` joins.

### 2. Time-To-Live (TTL) Carts
- **Decision:** Mongoose `expiresAt` with `expireAfterSeconds: 0`.
- **Trade-Off Justification:** The alternative was creating an automated chron-job. MongoDB's native TTL feature is significantly more memory-efficient and scalable as the cluster grows. The trade-off is losing forensic historical cart data once expired, which is acceptable since anonymous, un-converted carts provide low analytic value compared to the storage costs they incur.

## Validation Strategy

1. **Primary Layer: Zod (Middleware Level)**
   - Defends the application prior to controller logic execution.
   - Enforces strict type constraints (e.g., rejecting string representations of floats, ensuring quantity is an integer, rejecting negative prices).
   - Prevents invalid shapes from causing unhandled exceptions in the Node process.
   
2. **Secondary Layer: Mongoose Validators (Database Level)**
   - Protects data integrity deep in the pipeline. Ensures that even if internal controller logic manipulates objects improperly before a `.save()`, the DB enforces min/max validations and required fields.

## Edge Cases Considered

- **Sub-Zero Pricing Deductions:** The `pricingEngine.js` explicitly caps total discounts using `Math.max(0, original - discounts)` to prevent scenarios where aggressive flat-tier rewards could theoretically yield a negative final total (causing merchant loss).
- **Floating Point Math Anomalies:** Javascript's infamous `0.1 + 0.2 = 0.30000000000000004` problem is mitigated. The engine wraps calculations in `Math.round(val * 100) / 100`, ensuring safe two-decimal precision typical of financial computations.
- **Dangling Carts & Memory Leaks:** Avoided persisting completely empty carts upon initial `GET /api/cart` lookup. Creating DB records merely because an endpoint was hit without payload generates unnecessary overhead. It acts statelessly until an item is explicitly ingested.

## Summary

The microservice represents a resilient, defensively-programmed architecture capable of safely modeling complex financial promotions while securely guarding against bad actors via rigorous schema isolation, rate limiting, and type validation.
