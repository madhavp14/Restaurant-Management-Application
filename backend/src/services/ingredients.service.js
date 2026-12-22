const { Ingredient } = require('../models');
const AppError = require('../utils/AppError');

function formatIngredient(doc) {
  const obj = doc.toObject ? doc.toObject() : doc;
  return {
    ...obj,
    isLowStock: obj.quantity <= obj.lowStockThreshold,
  };
}

/**
 * List all ingredients sorted by name with low-stock indicator.
 */
async function listIngredients() {
  const items = await Ingredient.find().sort({ name: 1 }).lean();
  return items.map(formatIngredient);
}

/**
 * Create a new ingredient, rejecting duplicate names with 409.
 */
async function createIngredient({ name, unit, quantity = 0, lowStockThreshold = 0 }) {
  const existing = await Ingredient.findOne({ name });
  if (existing) {
    throw new AppError(409, 'INGREDIENT_EXISTS', `Ingredient '${name}' already exists`);
  }

  try {
    const created = await Ingredient.create({ name, unit, quantity, lowStockThreshold });
    return formatIngredient(created);
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(409, 'INGREDIENT_EXISTS', `Ingredient '${name}' already exists`);
    }
    throw err;
  }
}

/**
 * Atomically update ingredient stock via absolute quantity, relative delta, or threshold update.
 */
async function updateIngredientStock({ id, quantity, delta, lowStockThreshold }) {
  const updateOps = {};
  if (lowStockThreshold !== undefined) {
    updateOps.$set = { ...(updateOps.$set || {}), lowStockThreshold };
  }

  if (quantity !== undefined) {
    updateOps.$set = { ...(updateOps.$set || {}), quantity };
    const updated = await Ingredient.findByIdAndUpdate(id, updateOps, { new: true });
    if (!updated) {
      throw new AppError(404, 'INGREDIENT_NOT_FOUND', 'Ingredient not found');
    }
    return formatIngredient(updated);
  }

  if (delta !== undefined) {
    updateOps.$inc = { quantity: delta };
    const filter = delta < 0 ? { _id: id, quantity: { $gte: Math.abs(delta) } } : { _id: id };
    const updated = await Ingredient.findOneAndUpdate(filter, updateOps, { new: true });
    if (!updated) {
      const exists = await Ingredient.findById(id);
      if (!exists) {
        throw new AppError(404, 'INGREDIENT_NOT_FOUND', 'Ingredient not found');
      }
      throw new AppError(400, 'INSUFFICIENT_STOCK', 'Resulting stock quantity cannot be negative');
    }
    return formatIngredient(updated);
  }

  const updated = await Ingredient.findByIdAndUpdate(id, updateOps, { new: true });
  if (!updated) {
    throw new AppError(404, 'INGREDIENT_NOT_FOUND', 'Ingredient not found');
  }
  return formatIngredient(updated);
}

module.exports = {
  listIngredients,
  createIngredient,
  updateIngredientStock,
};
