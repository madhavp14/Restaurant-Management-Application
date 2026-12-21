const express = require('express');
const kitchenController = require('../controllers/kitchen.controller');
const { auth, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { updateLineStatusSchema, lineStatusParamsSchema } = require('../validators/kitchen.validator');

const router = express.Router();

router.use(auth);

router.get('/queue', authorize('kitchen', 'waiter', 'manager'), kitchenController.getQueue);

router.patch(
  '/tickets/:id/lines/:lineId/status',
  authorize('kitchen', 'waiter', 'manager'),
  validate(lineStatusParamsSchema, 'params'),
  validate(updateLineStatusSchema),
  kitchenController.updateLineStatus
);

module.exports = router;
