// Order Tickets business logic: filtered listing, retrieval, transactional ticket creation,
// line additions, server-side modifier/price snapshots, and atomic ingredient stock deduction.
// Follows Ticket.js, MenuItem.js, Ingredient.js, and Table.js schemas.
const mongoose = require('mongoose');
const { Ticket, MenuItem, Ingredient, Table } = require('../models');
const AppError = require('../utils/AppError');

const STAFF_READ_ROLES = ['waiter', 'kitchen', 'manager'];
const ORDER_WRITE_ROLES = ['waiter', 'manager'];
const CLOSED_TICKET_STATUSES = ['settled', 'cancelled'];

function assertRole(user, allowedRoles) {
  if (!user || !allowedRoles.includes(user.role)) {
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission for this action');
  }
}

// Validate client-selected modifiers against the MenuItem's modifierGroups definition
// and resolve authoritative integer-paise extraPrice values from the database.
function resolveModifiers(menuItem, selectedModifiers = []) {
  const groups = menuItem.modifierGroups || [];
  const groupByName = new Map(groups.map((g) => [g.name, g]));
  const countByGroup = new Map();
  const seenSelections = new Set();
  const resolved = [];

  for (const selection of selectedModifiers) {
    const group = groupByName.get(selection.groupName);
    if (!group) {
      throw new AppError(
        400,
        'INVALID_MODIFIER',
        `Modifier group '${selection.groupName}' does not exist for '${menuItem.name}'`
      );
    }

    const option = (group.options || []).find((opt) => opt.label === selection.optionLabel);
    if (!option) {
      throw new AppError(
        400,
        'INVALID_MODIFIER',
        `Modifier option '${selection.optionLabel}' is invalid for group '${group.name}'`
      );
    }

    const dedupeKey = `${group.name}::${option.label}`;
    if (seenSelections.has(dedupeKey)) {
      throw new AppError(
        400,
        'INVALID_MODIFIER',
        `Duplicate modifier '${option.label}' in group '${group.name}'`
      );
    }
    seenSelections.add(dedupeKey);

    const nextCount = (countByGroup.get(group.name) || 0) + 1;
    if (!group.multiSelect && nextCount > 1) {
      throw new AppError(
        400,
        'INVALID_MODIFIER',
        `Modifier group '${group.name}' allows only one selection`
      );
    }
    countByGroup.set(group.name, nextCount);

    resolved.push({
      groupName: group.name,
      optionLabel: option.label,
      extraPrice: option.extraPrice, // integer paise from DB
    });
  }

  for (const group of groups) {
    if (group.required && !countByGroup.get(group.name)) {
      throw new AppError(
        400,
        'MISSING_REQUIRED_MODIFIER',
        `Modifier group '${group.name}' is required for '${menuItem.name}'`
      );
    }
  }

  return resolved;
}

// Validate menu items, check availability, build server-side snapshots, and atomically
// deduct aggregated recipe ingredient quantities within the provided MongoDB session.
async function prepareLinesAndDeductStock(inputLines, userId, session) {
  const uniqueMenuIds = [...new Set(inputLines.map((line) => String(line.menuItemId)))];
  const menuItems = await MenuItem.find({ _id: { $in: uniqueMenuIds } })
    .session(session)
    .lean();
  const menuById = new Map(menuItems.map((item) => [String(item._id), item]));

  const ingredientNeeds = new Map();
  const now = new Date();
  const builtLines = [];

  for (const line of inputLines) {
    const item = menuById.get(String(line.menuItemId));
    if (!item) {
      throw new AppError(404, 'MENU_ITEM_NOT_FOUND', 'Menu item not found');
    }

    if (item.isAvailable !== true) {
      throw new AppError(
        409,
        'ITEM_UNAVAILABLE',
        `Menu item '${item.name}' is currently unavailable`
      );
    }

    const modifiers = resolveModifiers(item, line.modifiers);

    builtLines.push({
      menuItemId: item._id,
      nameSnapshot: item.name,
      priceSnapshot: item.price, // integer paise from DB
      quantity: line.quantity,
      modifiers,
      lineStatus: 'new',
      lineHistory: [{ status: 'new', changedBy: userId, at: now }],
    });

    for (const recipeEntry of item.recipe || []) {
      const needed = recipeEntry.qtyPerServing * line.quantity;
      if (needed > 0) {
        const key = String(recipeEntry.ingredientId);
        ingredientNeeds.set(key, (ingredientNeeds.get(key) || 0) + needed);
      }
    }
  }

  // Distinguish missing recipe ingredients (404) from insufficient stock (409).
  const ingredientIds = [...ingredientNeeds.keys()];
  if (ingredientIds.length > 0) {
    const existingIngredients = await Ingredient.find({ _id: { $in: ingredientIds } })
      .select('_id')
      .session(session)
      .lean();
    if (existingIngredients.length !== ingredientIds.length) {
      throw new AppError(
        404,
        'INGREDIENT_NOT_FOUND',
        'One or more recipe ingredients do not exist'
      );
    }
  }

  // Atomic conditional deduction for each required ingredient inside the transaction.
  // If any ingredient lacks stock, throwing aborts the transaction and rolls back all deductions.
  for (const [ingredientId, totalNeeded] of ingredientNeeds.entries()) {
    const updatedIngredient = await Ingredient.findOneAndUpdate(
      { _id: ingredientId, quantity: { $gte: totalNeeded } },
      { $inc: { quantity: -totalNeeded } },
      { new: true, session }
    ).lean();

    if (!updatedIngredient) {
      throw new AppError(
        409,
        'INSUFFICIENT_STOCK',
        'Insufficient ingredient stock to fulfill this order'
      );
    }
  }

  return builtLines;
}

// List tickets newest first, with optional status, tableId, and waiterId filters.
async function listTickets(query = {}, user) {
  assertRole(user, STAFF_READ_ROLES);

  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.tableId) filter.tableId = query.tableId;
  if (query.waiterId) filter.waiterId = query.waiterId;

  return Ticket.find(filter).sort({ createdAt: -1 }).lean();
}

// Retrieve a single ticket by ID.
async function getTicketById(id, user) {
  assertRole(user, STAFF_READ_ROLES);

  const ticket = await Ticket.findById(id).lean();
  if (!ticket) {
    throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
  }

  return ticket;
}

// Create a new order ticket inside a MongoDB transaction (requires a replica set such as Atlas).
// Atomically verifies table/menu availability, deducts recipe stock, creates the ticket with
// server-side snapshots, and links the table's currentTicketId.
async function createTicket(data, user) {
  assertRole(user, ORDER_WRITE_ROLES);

  const session = await mongoose.startSession();
  let createdTicket;

  try {
    await session.withTransaction(async () => {
      const table = await Table.findById(data.tableId).session(session).lean();
      if (!table) {
        throw new AppError(404, 'TABLE_NOT_FOUND', 'Table not found');
      }

      if (table.currentTicketId) {
        throw new AppError(
          409,
          'TABLE_HAS_ACTIVE_TICKET',
          'This table already has an active order ticket'
        );
      }

      const builtLines = await prepareLinesAndDeductStock(data.lines, user._id, session);
      const now = new Date();

      const [ticket] = await Ticket.create(
        [
          {
            tableId: data.tableId,
            waiterId: user._id,
            lines: builtLines,
            status: 'open',
            statusHistory: [{ status: 'open', changedBy: user._id, at: now }],
            notes: data.notes || '',
          },
        ],
        { session }
      );

      const updatedTable = await Table.findOneAndUpdate(
        { _id: data.tableId, currentTicketId: null },
        { $set: { status: 'occupied', currentTicketId: ticket._id } },
        { new: true, runValidators: true, session }
      ).lean();

      if (!updatedTable) {
        throw new AppError(
          409,
          'TABLE_HAS_ACTIVE_TICKET',
          'This table already has an active order ticket or no longer exists'
        );
      }

      createdTicket = ticket.toObject();
    });
  } finally {
    await session.endSession();
  }

  return createdTicket;
}

// Append new order lines to an existing open/active ticket inside a MongoDB transaction.
async function addTicketLines(id, data, user) {
  assertRole(user, ORDER_WRITE_ROLES);

  const session = await mongoose.startSession();
  let updatedTicket;

  try {
    await session.withTransaction(async () => {
      const existing = await Ticket.findById(id).session(session).lean();
      if (!existing) {
        throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
      }

      if (CLOSED_TICKET_STATUSES.includes(existing.status)) {
        throw new AppError(
          409,
          'INVALID_TICKET_STATUS',
          `Cannot add lines to a ticket with status '${existing.status}'`
        );
      }

      const builtLines = await prepareLinesAndDeductStock(data.lines, user._id, session);

      const updated = await Ticket.findOneAndUpdate(
        { _id: id, status: { $nin: CLOSED_TICKET_STATUSES } },
        { $push: { lines: { $each: builtLines } } },
        { new: true, runValidators: true, session }
      ).lean();

      if (!updated) {
        throw new AppError(
          409,
          'INVALID_TICKET_STATUS',
          'Ticket can no longer accept new lines'
        );
      }

      updatedTicket = updated;
    });
  } finally {
    await session.endSession();
  }

  return updatedTicket;
}

module.exports = {
  STAFF_READ_ROLES,
  ORDER_WRITE_ROLES,
  CLOSED_TICKET_STATUSES,
  listTickets,
  getTicketById,
  createTicket,
  addTicketLines,
};
