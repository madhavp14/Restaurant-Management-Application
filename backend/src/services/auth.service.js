// Authentication business logic: password hashing, credential checks, and JWT signing.
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const AppError = require('../utils/AppError');

// bcrypt cost factor (>= 10 per OWASP ASVS).
const SALT_ROUNDS = 10;

// Sign a JWT containing the user's ID (sub) and role.
function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

// Public self-registration always creates a `diner` account (never staff/manager).
async function registerDiner({ name, email, password }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({ name, email, passwordHash, role: 'diner' });
  const token = signToken(user);
  return { user: user.toSafeObject(), token };
}

// Verify email/password against the stored bcrypt hash and return a safe user + token.
async function login({ email, password }) {
  // Explicitly select passwordHash because the schema hides it by default.
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user || !user.isActive) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  const token = signToken(user);
  return { user: user.toSafeObject(), token };
}

module.exports = { registerDiner, login, signToken, SALT_ROUNDS };

