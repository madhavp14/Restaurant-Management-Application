const { z } = require('zod');
const { LINE_STATUSES } = require('../models/Ticket');

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

const updateLineStatusSchema = z
  .object({
    status: z.enum(LINE_STATUSES),
  })
  .strict();

const lineStatusParamsSchema = z
  .object({
    id: objectIdString,
    lineId: objectIdString,
  })
  .strict();

module.exports = {
  updateLineStatusSchema,
  lineStatusParamsSchema,
};
