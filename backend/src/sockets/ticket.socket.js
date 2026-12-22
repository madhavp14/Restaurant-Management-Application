// Socket.io helpers for real-time kitchen and waiter ticket updates.

function toIdString(value) {
  if (!value) return null;
  return typeof value === 'object' && value._id ? String(value._id) : String(value);
}

/**
 * Emit a newly created ticket to the kitchen room.
 */
function emitTicketNew(io, ticket) {
  if (!io || !ticket) return;
  io.to('kitchen').emit('ticket:new', ticket);
}

/**
 * Emit ticket updates to kitchen, the assigned waiter, and the table room.
 */
function emitTicketUpdated(io, ticket) {
  if (!io || !ticket) return;
  io.to('kitchen').emit('ticket:updated', ticket);

  const waiterId = toIdString(ticket.waiterId);
  if (waiterId) {
    io.to(`waiter:${waiterId}`).emit('ticket:updated', ticket);
  }

  const tableId = toIdString(ticket.tableId);
  if (tableId) {
    io.to(`table:${tableId}`).emit('ticket:updated', ticket);
  }
}

module.exports = { emitTicketNew, emitTicketUpdated };
