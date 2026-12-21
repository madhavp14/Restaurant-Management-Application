const express = require('express');
const ingredientsController = require('../controllers/ingredients.controller');
const { auth, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const {
  idParamSchema,
  createIngredientSchema,
  updateStockSchema,
} = require('../validators/ingredients.validator');

const router = express.Router();

router.use(auth);

router.get('/', authorize('kitchen', 'waiter', 'manager'), ingredientsController.list);
router.post('/', authorize('manager'), validate(createIngredientSchema), ingredientsController.create);
router.patch(
  '/:id/stock',
  authorize('kitchen', 'manager'),
  validate(idParamSchema, 'params'),
  validate(updateStockSchema),
  ingredientsController.updateStock
);

module.exports = router;
