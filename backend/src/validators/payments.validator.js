const { z } = require('zod');
const { PAYMENT_METHODS } = require('../models/Payment');

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

const dateString = z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
  message: 'Invalid date format',
});

const recordPaymentSchema = z
  .object({
    billId: objectIdString.optional(),
    splitIndex: z.number().int().min(0).default(0),
    amount: z.number().int().min(1),
    method: z.enum(PAYMENT_METHODS),
    reference: z.string().trim().max(120).optional().default(''),
  })
  .strict();

const listPaymentsQuerySchema = z
  .object({
    billId: objectIdString.optional(),
    method: z.enum(PAYMENT_METHODS).optional(),
    from: dateString.optional(),
    to: dateString.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()
  .refine((data) => !data.from || !data.to || Date.parse(data.from) <= Date.parse(data.to), {
    message: "'from' date must be before or equal to 'to' date",
  });

module.exports = {
  recordPaymentSchema,
  listPaymentsQuerySchema,
};
