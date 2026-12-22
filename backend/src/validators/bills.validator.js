const { z } = require('zod');

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

const idParamSchema = z
  .object({
    id: objectIdString,
  })
  .strict();

const createBillSchema = z
  .object({
    ticketId: objectIdString.optional(),
    taxAmount: z.number().int().min(0).default(0),
    discount: z.number().int().min(0).default(0),
  })
  .strict();

const splitEntrySchema = z
  .object({
    label: z.string().trim().min(1).max(80),
    amount: z.number().int().min(0),
  })
  .strict();

const splitBillSchema = z.discriminatedUnion('mode', [
  z
    .object({
      mode: z.literal('equal'),
      count: z.number().int().min(1).max(50),
    })
    .strict(),
  z
    .object({
      mode: z.enum(['by_item', 'custom']),
      splits: z.array(splitEntrySchema).min(1).max(50),
    })
    .strict(),
]);

module.exports = {
  idParamSchema,
  createBillSchema,
  splitBillSchema,
};
