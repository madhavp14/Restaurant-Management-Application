// Menu business logic: filtered listing, CRUD, availability toggle, and recipe checks.
// All monetary values (price, extraPrice) are stored and returned as integer paise.
const { MenuItem, Ingredient } = require('../models');
const AppError = require('../utils/AppError');

// Escape regex metacharacters so user search text cannot break or exploit RegExp.
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Verify every ingredientId referenced in a recipe exists before saving the menu item.
async function assertIngredientsExist(recipe) {
  if (!recipe || recipe.length === 0) return;

  const uniqueIds = [...new Set(recipe.map((entry) => String(entry.ingredientId)))];
  const existingCount = await Ingredient.countDocuments({ _id: { $in: uniqueIds } });

  if (existingCount !== uniqueIds.length) {
    throw new AppError(
      404,
      'INGREDIENT_NOT_FOUND',
      'One or more recipe ingredients do not exist'
    );
  }
}

// List menu items with optional search, category, and availability filters.
async function listMenu(query = {}) {
  const filter = {};

  if (query.category) {
    filter.category = query.category;
  }

  // Explicit boolean check because `false` is falsy in JavaScript.
  if (typeof query.isAvailable === 'boolean') {
    filter.isAvailable = query.isAvailable;
  }

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ name: pattern }, { description: pattern }];
  }

  return MenuItem.find(filter).sort({ category: 1, name: 1 }).lean();
}

// Create a new menu item (Mongoose applies schema defaults for omitted optional fields).
async function createMenuItem(data) {
  await assertIngredientsExist(data.recipe);
  const item = await MenuItem.create(data);
  return item.toObject();
}

// Update an existing menu item by ID. Throws 404 if the item does not exist.
async function updateMenuItem(id, data) {
  await assertIngredientsExist(data.recipe);

  const item = await MenuItem.findByIdAndUpdate(
    id,
    { $set: data },
    { new: true, runValidators: true }
  ).lean();

  if (!item) {
    throw new AppError(404, 'MENU_ITEM_NOT_FOUND', 'Menu item not found');
  }

  return item;
}

// Toggle a menu item's availability flag (isAvailable: true | false).
async function updateAvailability(id, isAvailable) {
  const item = await MenuItem.findByIdAndUpdate(
    id,
    { $set: { isAvailable } },
    { new: true, runValidators: true }
  ).lean();

  if (!item) {
    throw new AppError(404, 'MENU_ITEM_NOT_FOUND', 'Menu item not found');
  }

  return item;
}

// Hard-delete a menu item. The MenuItem model has no soft-delete field, and past tickets
// snapshot nameSnapshot/priceSnapshot at order time so historical bills remain accurate.
async function deleteMenuItem(id) {
  const item = await MenuItem.findByIdAndDelete(id).lean();

  if (!item) {
    throw new AppError(404, 'MENU_ITEM_NOT_FOUND', 'Menu item not found');
  }

  return item;
}

module.exports = {
  listMenu,
  createMenuItem,
  updateMenuItem,
  updateAvailability,
  deleteMenuItem,
};
