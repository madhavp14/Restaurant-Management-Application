// Order Tickets routes mounted at /api/tickets.
// All endpoints require authentication; roles follow STAFF_READ_ROLES / ORDER_WRITE_ROLES.
const express = require('express');
const ticketsController = require('../controllers/tickets.controller');
const { STAFF_READ_ROLES, ORDER_WRITE_ROLES } = require('../services/tickets.service');
const { auth, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  ticketIdParamsSchema,
  listTicketsQuerySchema,
  createTicketSchema,
  addTicketLinesSchema,
} = require('../validators/tickets.validator');

const router = express.Router();

// Protect every route in this router: must be authenticated first.
router.use(auth);

// Middleware order: auth -> authorize -> validate(params) -> validate(query/body) -> controller
router.get(
  '/',
  authorize(...STAFF_READ_ROLES),
  validate(listTicketsQuerySchema, 'query'),
  ticketsController.list
);

router.get(
  '/:id',
  authorize(...STAFF_READ_ROLES),
  validate(ticketIdParamsSchema, 'params'),
  ticketsController.getById
);

router.post(
  '/',
  authorize(...ORDER_WRITE_ROLES),
  validate(createTicketSchema),
  ticketsController.create
);

router.post(
  '/:id/lines',
  authorize(...ORDER_WRITE_ROLES),
  validate(ticketIdParamsSchema, 'params'),
  validate(addTicketLinesSchema),
  ticketsController.addLines
);

module.exports = router;
