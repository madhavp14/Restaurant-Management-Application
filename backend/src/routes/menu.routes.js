// Menu routes mounted at /api/menu.
// GET /api/menu is public so diners can browse; write endpoints require manager role.
const express = require('express');
const menuController = require('../controllers/menu.controller');
const { auth, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  menuItemIdParamsSchema,
  listMenuQuerySchema,
  createMenuItemSchema,
  updateMenuItemSchema,
  updateAvailabilitySchema,
} = require('../validators/menu.validator');

const router = express.Router();

// Public menu browsing with optional search, category, and isAvailable filters.
router.get('/', validate(listMenuQuerySchema, 'query'), menuController.list);

// Manager-only menu management endpoints.
// Middleware order: auth -> authorize -> validate(params) -> validate(body) -> controller
router.post(
  '/',
  auth,
  authorize('manager'),
  validate(createMenuItemSchema),
  menuController.create
);

router.put(
  '/:id',
  auth,
  authorize('manager'),
  validate(menuItemIdParamsSchema, 'params'),
  validate(updateMenuItemSchema),
  menuController.update
);

router.patch(
  '/:id/availability',
  auth,
  authorize('kitchen', 'manager'),
  validate(menuItemIdParamsSchema, 'params'),
  validate(updateAvailabilitySchema),
  menuController.updateAvailability
);

router.delete(
  '/:id',
  auth,
  authorize('manager'),
  validate(menuItemIdParamsSchema, 'params'),
  menuController.remove
);

module.exports = router;
