const mongoose = require('mongoose');

// Supported RBAC roles used across auth/authorize middleware.
const ROLES = ['diner', 'waiter', 'kitchen', 'manager'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    // select: false ensures passwordHash is never returned accidentally in queries.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'diner', required: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Strip internal/sensitive fields before sending user objects to the frontend.
userSchema.methods.toSafeObject = function toSafeObject() {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    isActive: this.isActive,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;

