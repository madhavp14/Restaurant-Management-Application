// Zod schemas for Reservations API endpoints (/api/reservations).
// Matches backend/src/models/Reservation.js and uses `.strict()` to reject unknown fields.
// Overlap/conflict rules (90-min window) live in reservations.service.js, not here.
const { z } = require('zod');
const { RESERVATION_STATUSES } = require('../models/Reservation');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

// ISO 8601 datetime string (accepts Z or timezone offset like +05:30), converted to Date.
const dateTimeSchema = z
  .string()
  .datetime({ offset: true, message: 'dateTime must be a valid ISO 8601 datetime with timezone' })
  .transform((val) => new Date(val));

// Calendar date string in YYYY-MM-DD format for list filtering.
const dateFilterSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be in YYYY-MM-DD format')
  .refine((val) => {
    const [y, m, d] = val.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d
    );
  }, 'date must be a valid calendar date');

// Reusable :id param validator for PATCH /api/reservations/:id and POST /api/reservations/:id/seat
const reservationIdParamsSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

// Query filters for GET /api/reservations
const listReservationsQuerySchema = z
  .object({
    date: dateFilterSchema.optional(),
    status: z.enum(RESERVATION_STATUSES).optional(),
  })
  .strict();

// Body schema for POST /api/reservations
// `status` defaults to 'booked', and `createdBy` / `statusHistory` are set server-side.
const createReservationSchema = z
  .object({
    tableId: objectIdSchema,
    customerName: z.string().trim().min(1, 'Customer name is required').max(100),
    phone: z.string().trim().min(1, 'Phone number is required').max(20),
    dateTime: dateTimeSchema,
    partySize: z.number().int('Party size must be an integer').min(1).max(30),
  })
  .strict();

// Body schema for PATCH /api/reservations/:id (rejects empty objects and unknown fields)
const updateReservationSchema = z
  .object({
    tableId: objectIdSchema.optional(),
    customerName: z.string().trim().min(1, 'Customer name cannot be empty').max(100).optional(),
    phone: z.string().trim().min(1, 'Phone number cannot be empty').max(20).optional(),
    dateTime: dateTimeSchema.optional(),
    partySize: z.number().int('Party size must be an integer').min(1).max(30).optional(),
    status: z.enum(RESERVATION_STATUSES).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

// Body schema for POST /api/reservations/:id/seat (no fields required; rejects unexpected keys)
const seatReservationSchema = z.object({}).strict();

module.exports = {
  objectIdSchema,
  reservationIdParamsSchema,
  listReservationsQuerySchema,
  createReservationSchema,
  updateReservationSchema,
  seatReservationSchema,
};
