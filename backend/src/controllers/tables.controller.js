// Thin HTTP handlers for Tables API endpoints; business logic lives in tables.service.js.
const tablesService = require('../services/tables.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

// GET /api/tables — list tables sorted by number, with optional status filter.
const list = asyncHandler(async (req, res) => {
  const tables = await tablesService.listTables(req.query);
  sendSuccess(res, { tables });
});

// POST /api/tables — create a new table.
const create = asyncHandler(async (req, res) => {
  const table = await tablesService.createTable(req.body);
  sendSuccess(res, { table }, 201);
});

// PATCH /api/tables/:id/status — update a table's status.
const updateStatus = asyncHandler(async (req, res) => {
  const table = await tablesService.updateTableStatus(req.params.id, req.body.status);
  sendSuccess(res, { table });
});

module.exports = { list, create, updateStatus };
