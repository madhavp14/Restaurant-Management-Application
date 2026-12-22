// Zod schemas for Order Tickets API endpoints (/api/tickets).
// Matches backend/src/models/Ticket.js and uses `.strict()` to reject unknown fields.
// Server-managed fields (waiterId, status, statusHistory, lineStatus, lineHistory,
// nameSnapshot, priceSnapshot, modifier extraPrice) are intentionally excluded.
const { z } = require('zod');
const { TICKET_STATUSES } = require('../models/Ticket');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

// Reusable :id param validator for GET /api/tickets/:id and POST /api/tickets/:id/lines
const ticketIdParamsSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

// Query filters for GET /api/tickets
const listTicketsQuerySchema = z
  .object({
    status: z.enum(TICKET_STATUSES).optional(),
    tableId: objectIdSchema.optional(),
    waiterId: objectIdSchema.optional(),
  })
  .strict();

// Client-submitted modifier selection (extraPrice is resolved server-side from MenuItem)
const selectedModifierInputSchema = z
  .object({
    groupName: z.string().trim().min(1, 'Modifier groupName is required').max(80),
    optionLabel: z.string().trim().min(1, 'Modifier optionLabel is required').max(80),
  })
  .strict();

// Client-submitted ticket line item
const ticketLineInputSchema = z
  .object({
    menuItemId: objectIdSchema,
    quantity: z.number().int('Quantity must be an integer').min(1, 'Quantity must be at least 1'),
    modifiers: z.array(selectedModifierInputSchema).max(20).optional(),
  })
  .strict();

// Body schema for POST /api/tickets
const createTicketSchema = z
  .object({
    tableId: objectIdSchema,
    lines: z
      .array(ticketLineInputSchema)
      .min(1, 'At least one order line is required')
      .max(100),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

// Body schema for POST /api/tickets/:id/lines
const addTicketLinesSchema = z
  .object({
    lines: z
      .array(ticketLineInputSchema)
      .min(1, 'At least one order line is required')
      .max(100),
  })
  .strict();

module.exports = {
  objectIdSchema,
  ticketIdParamsSchema,
  listTicketsQuerySchema,
  selectedModifierInputSchema,
  ticketLineInputSchema,
  createTicketSchema,
  addTicketLinesSchema,
};
