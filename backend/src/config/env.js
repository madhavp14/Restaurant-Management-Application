require('dotenv').config();

// Centralized environment configuration so no other file reads process.env directly.
const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: Number(process.env.PORT) || 5000,
  MONGO_URI: process.env.MONGO_URI || '',
  // Allow a deterministic fallback secret only during automated tests.
  JWT_SECRET: process.env.JWT_SECRET || (process.env.NODE_ENV === 'test' ? 'test-jwt-secret' : ''),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '1d',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:3000',
};

// Fail fast on startup in production if critical secrets are missing.
if (env.NODE_ENV === 'production') {
  for (const key of ['MONGO_URI', 'JWT_SECRET']) {
    if (!env[key]) throw new Error(`Missing required environment variable: ${key}`);
  }
}

module.exports = env;

