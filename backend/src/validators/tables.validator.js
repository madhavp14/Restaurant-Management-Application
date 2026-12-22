// Zod schemas for Tables API endpoints (/api/tables).
// Matches backend/src/models/Table.js and uses `.strict()` to reject unknown fields.
const { z } = require('zod');
const { TABLE_STATUSES } = require('../models/Table');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

// Reusable :id param validator for PATCH /api/tables/:id/status
const tableIdParamsSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

// Query filters for GET /api/tables
const listTablesQuerySchema = z
  .object({
    status: z.enum(TABLE_STATUSES).optional(),
  })
  .strict();

// Body schema for POST /api/tables (status defaults to 'free' in Table model)
const createTableSchema = z
  .object({
    number: z.number().int('Table number must be an integer').min(1),
    capacity: z.number().int('Capacity must be an integer').min(1).max(30),
  })
  .strict();

// Body schema for PATCH /api/tables/:id/status
const updateTableStatusSchema = z
  .object({
    status: z.enum(TABLE_STATUSES),
  })
  .strict();

module.exports = {
  objectIdSchema,
  tableIdParamsSchema,
  listTablesQuerySchema,
  createTableSchema,
  updateTableStatusSchema,
};
