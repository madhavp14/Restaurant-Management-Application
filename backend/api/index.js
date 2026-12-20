// Vercel serverless entry point for the Express API.
// Reuses the Mongoose connection across warm invocations.
const mongoose = require('mongoose');
const app = require('../src/app');
const connectDB = require('../src/config/db');

module.exports = async (req, res) => {
  if (mongoose.connection.readyState === 0) {
    await connectDB();
  }
  return app(req, res);
};

