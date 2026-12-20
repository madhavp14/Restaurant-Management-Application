const mongoose = require('mongoose');
const env = require('./env');

// Connect to MongoDB (use Atlas replica set so multi-document transactions work).
async function connectDB(uri = env.MONGO_URI) {
  if (!uri) {
    throw new Error('MONGO_URI is not set. Add it to backend/.env (see .env.example).');
  }
  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

module.exports = connectDB;