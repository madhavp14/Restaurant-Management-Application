const { z } = require('zod');

const dateString = z.string().refine((val) => !Number.isNaN(Date.parse(val)), {
  message: 'Invalid date format',
});

const dateRangeValid = (data) => !data.from || !data.to || Date.parse(data.from) <= Date.parse(data.to);
const dateRangeMessage = { message: "'from' date must be before or equal to 'to' date" };

const dateRangeQuerySchema = z
  .object({
    from: dateString.optional(),
    to: dateString.optional(),
  })
  .strict()
  .refine(dateRangeValid, dateRangeMessage);

const topItemsQuerySchema = z
  .object({
    from: dateString.optional(),
    to: dateString.optional(),
    limit: z.coerce.number().int().min(1).max(50).default(10),
  })
  .strict()
  .refine(dateRangeValid, dateRangeMessage);

module.exports = {
  dateRangeQuerySchema,
  topItemsQuerySchema,
};
