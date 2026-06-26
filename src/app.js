const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const cartRoutes = require('./routes/cartRoutes');
const errorHandler = require('./middlewares/error');

const app = express();

// Set security HTTP headers (Feature X security reinforcement)
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:"]
    }
  }
}));

// Enable CORS
app.use(cors());

// Ingestion/request logging (Feature X auditing support)
app.use(morgan('dev'));

// Parse incoming requests JSON
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets for the developer playground UI
app.use(express.static(path.join(__dirname, 'public')));

// Rate Limiter: Prevent abuse of cart and pricing API (Feature X)
const apiLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000, // default 15m
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too Many Requests',
    message: 'Rate limit exceeded. Please try again later.'
  }
});

// Apply rate limiting to all API routes
app.use('/api/', apiLimiter);

// API Health Check Route
app.use('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    status: 'Healthy',
    timestamp: new Date(),
    uptime: process.uptime()
  });
});

// Mount cart routes
app.use('/api/cart', cartRoutes);

// Catch-all route to serve the SPA developer dashboard for unmatched paths
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Global centralized error handler middleware
app.use(errorHandler);

module.exports = app;
