const { Ticket } = require('../models');
const AppError = require('../utils/AppError');
const { emitTicketUpdated } = require('../sockets/ticket.socket');

// Strict forward-only kitchen line stage transitions.
const ALLOWED_TRANSITIONS = {
  new: 'preparing',
  preparing: 'ready',
  ready: 'served',
};

// Role guard per stage transition (enforced server-side).
const TRANSITION_ROLES = {
  preparing: ['kitchen', 'manager'],
  ready: ['kitchen', 'manager'],
  served: ['waiter', 'manager'],
};

function computeTicketStatus(lines) {
  if (!lines.length) return 'open';
  const statuses = lines.map((line) => line.lineStatus);
  if (statuses.every((s) => s === 'served')) return 'served';
  if (statuses.every((s) => s === 'ready' || s === 'served')) return 'ready';
  if (statuses.some((s) => s === 'preparing' || s === 'ready' || s === 'served')) {
    return 'in_progress';
  }
  return 'open';
}

/**
 * Fetch active tickets for the kitchen display queue (oldest first).
 */
async function getKitchenQueue() {
  return Ticket.find({ status: { $in: ['open', 'in_progress', 'ready'] } })
    .populate('tableId', 'number status')
    .populate('waiterId', 'name')
    .sort({ createdAt: 1 });
}

/**
 * Advance a single ticket line through strict kitchen stages and emit Socket.io update.
 */
async function updateTicketLineStatus({ ticketId, lineId, nextStatus, userId, userRole, io }) {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
  }
  if (ticket.status === 'settled' || ticket.status === 'cancelled') {
    throw new AppError(400, 'TICKET_CLOSED', `Cannot update lines on a ${ticket.status} ticket`);
  }

  const line = ticket.lines.id(lineId);
  if (!line) {
    throw new AppError(404, 'LINE_NOT_FOUND', 'Ticket line not found');
  }

  const expectedNext = ALLOWED_TRANSITIONS[line.lineStatus];
  if (expectedNext !== nextStatus) {
    throw new AppError(
      400,
      'INVALID_STAGE_TRANSITION',
      `Invalid transition from '${line.lineStatus}' to '${nextStatus}'`
    );
  }

  const allowedRoles = TRANSITION_ROLES[nextStatus];
  if (userRole && allowedRoles && !allowedRoles.includes(userRole)) {
    throw new AppError(403, 'FORBIDDEN', `Role '${userRole}' cannot mark a line as '${nextStatus}'`);
  }

  const now = new Date();
  line.lineStatus = nextStatus;
  line.lineHistory.push({ status: nextStatus, changedBy: userId, at: now });

  const nextTicketStatus = computeTicketStatus(ticket.lines);
  if (nextTicketStatus !== ticket.status) {
    ticket.status = nextTicketStatus;
    ticket.statusHistory.push({ status: nextTicketStatus, changedBy: userId, at: now });
  }

  await ticket.save();
  emitTicketUpdated(io, ticket);
  return ticket;
}

module.exports = {
  ALLOWED_TRANSITIONS,
  computeTicketStatus,
  getKitchenQueue,
  updateTicketLineStatus,
};
