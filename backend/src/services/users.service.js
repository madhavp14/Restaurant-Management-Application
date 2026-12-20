// Manager-only user management service (list, create staff/users, update role/status).
const bcrypt = require('bcryptjs');
const { User } = require('../models');
const AppError = require('../utils/AppError');
const { SALT_ROUNDS } = require('./auth.service');

// Return all users without password hashes, newest first.
async function listUsers() {
  const users = await User.find().sort({ createdAt: -1 });
  return users.map((u) => u.toSafeObject());
}

// Create a user with an explicit role (used by managers to onboard waiters/kitchen staff).
async function createUser({ name, email, password, role, isActive = true }) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({ name, email, passwordHash, role, isActive });
  return user.toSafeObject();
}

// Update editable user fields (name, role, or active flag).
async function updateUser(id, updates) {
  const user = await User.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  });
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }
  return user.toSafeObject();
}

module.exports = { listUsers, createUser, updateUser };

