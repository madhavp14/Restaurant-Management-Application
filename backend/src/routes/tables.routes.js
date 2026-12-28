// Tables routes mounted at /api/tables.
// GET /api/tables is public; write endpoints require manager role.
const express = require('express');
const tablesController = require('../controllers/tables.controller');
const { auth, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  tableIdParamsSchema,
  listTablesQuerySchema,
  createTableSchema,
  updateTableStatusSchema,
} = require('../validators/tables.validator');

const router = express.Router();

// Public table listing with optional status filter.
router.get('/', validate(listTablesQuerySchema, 'query'), tablesController.list);

// Manager-only table management endpoints.
// Middleware order: auth -> authorize -> validate(params) -> validate(body) -> controller
router.post(
  '/',
  auth,
  authorize('manager'),
  validate(createTableSchema),
  tablesController.create
);

router.patch(
  '/:id/status',
  auth,
  authorize('waiter', 'manager'),
  validate(tableIdParamsSchema, 'params'),
  validate(updateTableStatusSchema),
  tablesController.updateStatus
);

module.exports = router;
