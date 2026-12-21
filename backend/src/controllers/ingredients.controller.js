const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const ingredientsService = require('../services/ingredients.service');

const list = asyncHandler(async (req, res) => {
  const ingredients = await ingredientsService.listIngredients();
  return sendSuccess(res, { ingredients });
});

const create = asyncHandler(async (req, res) => {
  const ingredient = await ingredientsService.createIngredient(req.body);
  return sendSuccess(res, { ingredient }, 201);
});

const updateStock = asyncHandler(async (req, res) => {
  const ingredient = await ingredientsService.updateIngredientStock({
    id: req.params.id,
    ...req.body,
  });
  return sendSuccess(res, { ingredient });
});

module.exports = { list, create, updateStock };
