// Tables business logic: listing, creation, and status updates.
// Follows backend/src/models/Table.js without modifying the schema.
const { Table } = require('../models');
const AppError = require('../utils/AppError');

// List tables sorted by table number, with optional status filter.
async function listTables(query = {}) {
  const filter = {};

  if (query.status) {
    filter.status = query.status;
  }

  return Table.find(filter).sort({ number: 1 }).lean();
}

// Create a new table with validated number and capacity (status defaults to 'free').
// Catches MongoDB duplicate key error (11000) to avoid race conditions on unique `number`.
async function createTable(data) {
  try {
    const table = await Table.create({
      number: data.number,
      capacity: data.capacity,
    });
    return table.toObject();
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(
        409,
        'TABLE_NUMBER_EXISTS',
        `Table number ${data.number} already exists`
      );
    }
    throw err;
  }
}

// Update a table's status by ID and return the updated plain object.
async function updateTableStatus(id, status) {
  const table = await Table.findByIdAndUpdate(
    id,
    { $set: { status } },
    { new: true, runValidators: true }
  ).lean();

  if (!table) {
    throw new AppError(404, 'TABLE_NOT_FOUND', 'Table not found');
  }

  return table;
}

module.exports = {
  listTables,
  createTable,
  updateTableStatus,
};
