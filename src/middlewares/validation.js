const { z } = require('zod');

// Schema for adding/modifying items (Ingestion)
const itemIngestionSchema = z.object({
  body: z.object({
    productId: z.string({
      required_error: 'productId is required'
    }).min(1, 'productId cannot be empty'),
    name: z.string({
      required_error: 'name is required'
    }).min(1, 'name cannot be empty'),
    category: z.string({
      required_error: 'category is required'
    }).min(1, 'category cannot be empty'),
    price: z.number({
      required_error: 'price is required'
    }).min(0, 'price cannot be negative'),
    quantity: z.number({
      required_error: 'quantity is required'
    }).int('quantity must be an integer').min(1, 'quantity must be at least 1')
  })
});

// Schema for directly updating an item's quantity
const itemUpdateSchema = z.object({
  body: z.object({
    quantity: z.number({
      required_error: 'quantity is required'
    }).int('quantity must be an integer').min(0, 'quantity must be non-negative')
  })
});

/**
 * Zod validation middleware wrapper
 * @param {z.Schema} schema - Zod schema to validate against
 */
const validate = (schema) => (req, res, next) => {
  try {
    schema.parse({
      body: req.body,
      query: req.query,
      params: req.params
    });
    next();
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errorDetails = error.issues.map(err => ({
        field: err.path.slice(1).join('.'), // Remove 'body'/'query' prefix
        message: err.message
      }));

      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: errorDetails
      });
    }
    next(error);
  }
};

module.exports = {
  validate,
  itemIngestionSchema,
  itemUpdateSchema
};
