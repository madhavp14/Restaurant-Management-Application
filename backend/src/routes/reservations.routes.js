// Reservations routes mounted at /api/reservations.
// Restricted to floor and management staff ('waiter', 'manager').
const express = require('express');
const reservationsController = require('../controllers/reservations.controller');
const { auth, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  reservationIdParamsSchema,
  listReservationsQuerySchema,
  createReservationSchema,
  updateReservationSchema,
  seatReservationSchema,
} = require('../validators/reservations.validator');

const router = express.Router();

// Protect every route in this router: must be authenticated AND have role 'waiter' or 'manager'.
router.use(auth, authorize('waiter', 'manager'));

// Middleware order: auth -> authorize -> validate(params) -> validate(body/query) -> controller
router.get('/', validate(listReservationsQuerySchema, 'query'), reservationsController.list);

router.post('/', validate(createReservationSchema), reservationsController.create);

router.patch(
  '/:id',
  validate(reservationIdParamsSchema, 'params'),
  validate(updateReservationSchema),
  reservationsController.update
);

router.post(
  '/:id/seat',
  validate(reservationIdParamsSchema, 'params'),
  validate(seatReservationSchema),
  reservationsController.seat
);

module.exports = router;
