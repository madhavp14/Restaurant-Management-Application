// Thin HTTP handlers for Menu API endpoints; business logic lives in menu.service.js.
const menuService = require('../services/menu.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

// GET /api/menu — list menu items with optional search, category, and availability filters.
const list = asyncHandler(async (req, res) => {
  const items = await menuService.listMenu(req.query);
  sendSuccess(res, { items });
});

// POST /api/menu — create a new menu item.
const create = asyncHandler(async (req, res) => {
  const item = await menuService.createMenuItem(req.body);
  sendSuccess(res, { item }, 201);
});

// PUT /api/menu/:id — update an existing menu item.
const update = asyncHandler(async (req, res) => {
  const item = await menuService.updateMenuItem(req.params.id, req.body);
  sendSuccess(res, { item });
});

// PATCH /api/menu/:id/availability — toggle a menu item's availability.
const updateAvailability = asyncHandler(async (req, res) => {
  const item = await menuService.updateAvailability(req.params.id, req.body.isAvailable);
  sendSuccess(res, { item });
});

// DELETE /api/menu/:id — delete a menu item.
const remove = asyncHandler(async (req, res) => {
  const item = await menuService.deleteMenuItem(req.params.id);
  sendSuccess(res, { item });
});

module.exports = { list, create, update, updateAvailability, remove };
