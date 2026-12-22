// Thin HTTP handlers for Order Tickets API endpoints; business logic lives in tickets.service.js.
const ticketsService = require('../services/tickets.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

// GET /api/tickets — list tickets newest first, with optional status, tableId, waiterId filters.
const list = asyncHandler(async (req, res) => {
  const tickets = await ticketsService.listTickets(req.query, req.user);
  sendSuccess(res, { tickets });
});

// GET /api/tickets/:id — retrieve a single ticket by ID.
const getById = asyncHandler(async (req, res) => {
  const ticket = await ticketsService.getTicketById(req.params.id, req.user);
  sendSuccess(res, { ticket });
});

// POST /api/tickets — create a new order ticket and notify the kitchen room after commit.
const create = asyncHandler(async (req, res) => {
  const ticket = await ticketsService.createTicket(req.body, req.user);

  const io = req.app.get('io');
  if (io) {
    try {
      io.to('kitchen').emit('ticket:new', { ticket });
    } catch (err) {
      console.error('[SOCKET] Failed to emit ticket:new:', err.message);
    }
  }

  sendSuccess(res, { ticket }, 201);
});

// POST /api/tickets/:id/lines — append new lines to an existing open/active ticket.
const addLines = asyncHandler(async (req, res) => {
  const ticket = await ticketsService.addTicketLines(req.params.id, req.body, req.user);

  const io = req.app.get('io');
  if (io) {
    try {
      io.to('kitchen').emit('ticket:updated', { ticket });
    } catch (err) {
      console.error('[SOCKET] Failed to emit ticket:updated:', err.message);
    }
  }

  sendSuccess(res, { ticket });
});

module.exports = { list, getById, create, addLines };
