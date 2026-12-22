// Zod schemas for auth and user-management endpoints.
// `.strict()` rejects any unexpected/unknown fields to protect against mass assignment.
const { z } = require('zod');
const { ROLES } = require('../models/User');

const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(160),
    password: z.string().min(6).max(100),
  })
  .strict();

const loginSchema = z
  .object({
    email: z.string().trim().email().max(160),
    password: z.string().min(1).max(100),
  })
  .strict();

const createUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.string().trim().email().max(160),
    password: z.string().min(6).max(100),
    role: z.enum(ROLES),
    isActive: z.boolean().optional(),
  })
  .strict();

const updateUserSchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    role: z.enum(ROLES).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

module.exports = { registerSchema, loginSchema, createUserSchema, updateUserSchema };

