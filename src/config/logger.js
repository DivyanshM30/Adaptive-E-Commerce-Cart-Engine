const logger = {
  info: (message, meta = '') => {
    const timestamp = new Date().toISOString();
    console.log(`[\x1b[32mINFO\x1b[0m] [${timestamp}] ${message}`, meta ? JSON.stringify(meta) : '');
  },
  warn: (message, meta = '') => {
    const timestamp = new Date().toISOString();
    console.warn(`[\x1b[33mWARN\x1b[0m] [${timestamp}] ${message}`, meta ? JSON.stringify(meta) : '');
  },
  error: (message, meta = '') => {
    const timestamp = new Date().toISOString();
    console.error(`[\x1b[31mERROR\x1b[0m] [${timestamp}] ${message}`, meta ? JSON.stringify(meta) : '');
  },
  debug: (message, meta = '') => {
    if (process.env.NODE_ENV !== 'production') {
      const timestamp = new Date().toISOString();
      console.log(`[\x1b[36mDEBUG\x1b[0m] [${timestamp}] ${message}`, meta ? JSON.stringify(meta) : '');
    }
  }
};

module.exports = logger;
