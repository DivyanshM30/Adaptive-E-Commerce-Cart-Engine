// Load environment variables
require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/db');
const logger = require('./config/logger');
const mongoose = require('mongoose');

const PORT = process.env.PORT || 3000;

// Initialize database connection
connectDB();

// Start Server
const server = app.listen(PORT, () => {
  logger.info(`Server is running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});

// Handle graceful shutdown on system interrupt signals
const gracefulShutdown = (signal) => {
  logger.warn(`Received ${signal}. Shutting down server gracefully...`);
  
  server.close(async () => {
    logger.info('HTTP server closed.');
    
    try {
      await mongoose.connection.close();
      logger.info('MongoDB connection closed.');
      process.exit(0);
    } catch (err) {
      logger.error('Error closing MongoDB connection:', err);
      process.exit(1);
    }
  });
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Handle uncaught exceptions and unhandled promise rejections
process.on('unhandledRejection', (err) => {
  logger.error(`Unhandled Promise Rejection: ${err.message}`, err.stack);
  // Gracefully exit
  server.close(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
  logger.error(`Uncaught Exception: ${err.message}`, err.stack);
  // Gracefully exit
  process.exit(1);
});
