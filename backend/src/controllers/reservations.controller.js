// Thin HTTP handlers for Reservations API endpoints; business logic lives in reservations.service.js.
const reservationsService = require('../services/reservations.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

// GET /api/reservations — list reservations with optional date and status filters.
const list = asyncHandler(async (req, res) => {
  const reservations = await reservationsService.listReservations(req.query);
  sendSuccess(res, { reservations });
});

// POST /api/reservations — create a new reservation.
const create = asyncHandler(async (req, res) => {
  const reservation = await reservationsService.createReservation(req.body, req.user._id);
  sendSuccess(res, { reservation }, 201);
});

// PATCH /api/reservations/:id — update a booked reservation or its status.
const update = asyncHandler(async (req, res) => {
  const reservation = await reservationsService.updateReservation(
    req.params.id,
    req.body,
    req.user._id
  );
  sendSuccess(res, { reservation });
});

// POST /api/reservations/:id/seat — seat a booked reservation and mark its table occupied.
const seat = asyncHandler(async (req, res) => {
  const result = await reservationsService.seatReservation(req.params.id, req.user._id);
  sendSuccess(res, result);
});

module.exports = { list, create, update, seat };
