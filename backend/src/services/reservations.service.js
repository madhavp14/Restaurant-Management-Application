// Reservations business logic: filtered listing, 90-min overlap guard, explicit status
// transitions, and transactional seating. Follows Reservation.js and Table.js schemas.
const mongoose = require('mongoose');
const { Reservation, Table } = require('../models');
const AppError = require('../utils/AppError');

// 90-minute conflict window enforced before and after active reservations on the same table.
const OVERLAP_WINDOW_MS = 90 * 60 * 1000;

// Both 'booked' and 'seated' reservations occupy the 90-minute dining window.
// 'cancelled' and 'no_show' reservations release the slot.
const ACTIVE_CONFLICT_STATUSES = ['booked', 'seated'];

// Table statuses that may accept a newly seated reservation.
// 'occupied' and 'needs_cleaning' tables cannot be seated.
const SEATABLE_TABLE_STATUSES = ['free', 'reserved'];

// Explicit status transition rules for PATCH updates.
// Transitioning 'booked' -> 'seated' is intentionally excluded from PATCH and must go
// through seatReservation() so table availability and occupancy stay consistent.
const ALLOWED_UPDATE_TRANSITIONS = {
  booked: ['cancelled', 'no_show'],
  seated: [],
  cancelled: [],
  no_show: [],
};

// Verify the referenced table exists and can accommodate the requested party size.
async function assertTableExistsAndFits(tableId, partySize) {
  const table = await Table.findById(tableId).lean();

  if (!table) {
    throw new AppError(404, 'TABLE_NOT_FOUND', 'Table not found');
  }

  if (partySize > table.capacity) {
    throw new AppError(
      400,
      'CAPACITY_EXCEEDED',
      `Party size (${partySize}) exceeds table capacity (${table.capacity})`
    );
  }

  return table;
}

// Enforce the 90-minute overlap rule for 'booked' and 'seated' reservations on the same table.
// Strict inequalities ($gt / $lt) allow back-to-back bookings exactly 90 minutes apart.
//
// Concurrency note: MongoDB does not provide a native time-range exclusion constraint.
// This check-then-write query reduces conflicts using the { tableId, dateTime, status } index,
// but does NOT fully guarantee race-free booking under simultaneous overlapping requests
// (two concurrent requests can both observe no conflict before either inserts). Eliminating
// that race completely would require a schema/model change such as a per-table lock or slot bucket.
async function assertNoOverlap({ tableId, dateTime, excludeId }) {
  const targetMs = new Date(dateTime).getTime();
  const windowStart = new Date(targetMs - OVERLAP_WINDOW_MS);
  const windowEnd = new Date(targetMs + OVERLAP_WINDOW_MS);

  const filter = {
    tableId,
    status: { $in: ACTIVE_CONFLICT_STATUSES },
    dateTime: { $gt: windowStart, $lt: windowEnd },
  };

  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  const conflict = await Reservation.findOne(filter).lean();

  if (conflict) {
    throw new AppError(
      409,
      'RESERVATION_CONFLICT',
      'This table already has a booked or seated reservation within 90 minutes of the requested time'
    );
  }
}

// Validate that changing from currentStatus to nextStatus is explicitly allowed via PATCH.
function assertAllowedUpdateTransition(currentStatus, nextStatus) {
  if (nextStatus === currentStatus) return;

  if (currentStatus === 'booked' && nextStatus === 'seated') {
    throw new AppError(
      400,
      'INVALID_STATUS_TRANSITION',
      "Use the seat endpoint to transition a reservation from 'booked' to 'seated'"
    );
  }

  const allowed = ALLOWED_UPDATE_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      400,
      'INVALID_STATUS_TRANSITION',
      `Cannot transition reservation from '${currentStatus}' to '${nextStatus}'`
    );
  }
}

// List reservations sorted chronologically, with optional UTC date (YYYY-MM-DD) and status filters.
async function listReservations(query = {}) {
  const filter = {};

  if (query.status) {
    filter.status = query.status;
  }

  if (query.date) {
    const [year, month, day] = query.date.split('-').map(Number);
    const dayStart = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
    const dayEnd = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
    filter.dateTime = { $gte: dayStart, $lte: dayEnd };
  }

  return Reservation.find(filter).sort({ dateTime: 1 }).lean();
}

// Create a new reservation with server-managed status, createdBy, and initial statusHistory.
async function createReservation(data, userId) {
  await assertTableExistsAndFits(data.tableId, data.partySize);
  await assertNoOverlap({ tableId: data.tableId, dateTime: data.dateTime });

  const reservation = await Reservation.create({
    tableId: data.tableId,
    customerName: data.customerName,
    phone: data.phone,
    dateTime: data.dateTime,
    partySize: data.partySize,
    status: 'booked',
    createdBy: userId,
    statusHistory: [{ status: 'booked', changedBy: userId, at: new Date() }],
  });

  return reservation.toObject();
}

// Update a 'booked' reservation, enforcing explicit transitions, capacity, and overlap rules.
// Terminal reservations ('seated', 'cancelled', 'no_show') cannot be edited or reopened.
async function updateReservation(id, data, userId) {
  const existing = await Reservation.findById(id).lean();

  if (!existing) {
    throw new AppError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found');
  }

  if (data.status !== undefined) {
    assertAllowedUpdateTransition(existing.status, data.status);
  }

  if (existing.status !== 'booked') {
    throw new AppError(
      409,
      'INVALID_RESERVATION_STATUS',
      `Reservations with status '${existing.status}' cannot be modified`
    );
  }

  const nextTableId = data.tableId ?? existing.tableId;
  const nextPartySize = data.partySize ?? existing.partySize;
  const nextDateTime = data.dateTime ?? existing.dateTime;
  const nextStatus = data.status ?? existing.status;

  if (data.tableId !== undefined || data.partySize !== undefined) {
    await assertTableExistsAndFits(nextTableId, nextPartySize);
  }

  // Re-check 90-minute overlap when moving a still-booked reservation to a different table/time.
  if (
    nextStatus === 'booked' &&
    (data.tableId !== undefined || data.dateTime !== undefined)
  ) {
    await assertNoOverlap({
      tableId: nextTableId,
      dateTime: nextDateTime,
      excludeId: id,
    });
  }

  const update = { $set: data };
  const isStatusChange = data.status !== undefined && data.status !== existing.status;

  if (isStatusChange) {
    update.$push = {
      statusHistory: { status: data.status, changedBy: userId, at: new Date() },
    };
  }

  // Guard the write with status: 'booked' so a concurrent seat/cancel cannot be overwritten.
  const updated = await Reservation.findOneAndUpdate(
    { _id: id, status: 'booked' },
    update,
    { new: true, runValidators: true }
  ).lean();

  if (!updated) {
    throw new AppError(
      409,
      'INVALID_RESERVATION_STATUS',
      'Reservation is no longer in booked status'
    );
  }

  return updated;
}

// Seat a 'booked' reservation onto a 'free' or 'reserved' table.
//
// Consistency strategy: Uses a MongoDB multi-document transaction (requires a replica set,
// such as MongoDB Atlas, per backend/src/config/db.js). Both the reservation update
// (status: 'booked' -> 'seated' + statusHistory) and the table update
// (status: 'free' | 'reserved' -> 'occupied') commit together or roll back together.
async function seatReservation(id, userId) {
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const reservation = await Reservation.findById(id).session(session).lean();

      if (!reservation) {
        throw new AppError(404, 'RESERVATION_NOT_FOUND', 'Reservation not found');
      }

      if (reservation.status !== 'booked') {
        throw new AppError(
          409,
          'INVALID_RESERVATION_STATUS',
          `Cannot seat a reservation with status '${reservation.status}'`
        );
      }

      const table = await Table.findById(reservation.tableId).session(session).lean();

      if (!table) {
        throw new AppError(404, 'TABLE_NOT_FOUND', 'Table not found');
      }

      if (!SEATABLE_TABLE_STATUSES.includes(table.status)) {
        throw new AppError(
          409,
          'TABLE_NOT_AVAILABLE',
          `Cannot seat reservation because table is currently '${table.status}'`
        );
      }

      const updatedReservation = await Reservation.findOneAndUpdate(
        { _id: id, status: 'booked' },
        {
          $set: { status: 'seated' },
          $push: {
            statusHistory: { status: 'seated', changedBy: userId, at: new Date() },
          },
        },
        { new: true, runValidators: true, session }
      ).lean();

      if (!updatedReservation) {
        throw new AppError(
          409,
          'INVALID_RESERVATION_STATUS',
          'Reservation is no longer in booked status'
        );
      }

      const updatedTable = await Table.findOneAndUpdate(
        { _id: reservation.tableId, status: { $in: SEATABLE_TABLE_STATUSES } },
        { $set: { status: 'occupied' } },
        { new: true, runValidators: true, session }
      ).lean();

      if (!updatedTable) {
        throw new AppError(
          409,
          'TABLE_NOT_AVAILABLE',
          'Table is no longer available for seating'
        );
      }

      result = { reservation: updatedReservation, table: updatedTable };
    });
  } finally {
    await session.endSession();
  }

  return result;
}

module.exports = {
  OVERLAP_WINDOW_MS,
  ACTIVE_CONFLICT_STATUSES,
  SEATABLE_TABLE_STATUSES,
  ALLOWED_UPDATE_TRANSITIONS,
  listReservations,
  createReservation,
  updateReservation,
  seatReservation,
};
