// Thin HTTP handlers for manager-only user management endpoints.
const usersService = require('../services/users.service');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

// GET /api/users — list all staff and diner accounts.
const list = asyncHandler(async (req, res) => {
  const users = await usersService.listUsers();
  sendSuccess(res, { users });
});

// POST /api/users — create a new user with a specified role.
const create = asyncHandler(async (req, res) => {
  const user = await usersService.createUser(req.body);
  sendSuccess(res, { user }, 201);
});

// PATCH /api/users/:id — update a user's name, role, or active status.
const update = asyncHandler(async (req, res) => {
  const user = await usersService.updateUser(req.params.id, req.body);
  sendSuccess(res, { user });
});

module.exports = { list, create, update };

