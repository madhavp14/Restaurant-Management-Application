const { Bill, Ticket } = require('../models');
const AppError = require('../utils/AppError');

/**
 * Compute integer paise subtotal from snapshotted ticket line prices and modifiers.
 */
function calculateTicketSubtotal(ticket) {
  return ticket.lines.reduce((total, line) => {
    const modifiersExtra = (line.modifiers || []).reduce((sum, mod) => sum + (mod.extraPrice || 0), 0);
    return total + (line.priceSnapshot + modifiersExtra) * line.quantity;
  }, 0);
}

/**
 * Compute equal integer-paise splits, assigning remainder paise to the first splits.
 */
function buildEqualSplits(totalPaise, count) {
  const base = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;
  return Array.from({ length: count }, (_, idx) => ({
    label: `Split ${idx + 1}`,
    amount: idx < remainder ? base + 1 : base,
    paid: false,
  }));
}

/**
 * Generate a 1-to-1 bill for a ticket.
 */
async function createBillForTicket({ ticketId, taxAmount = 0, discount = 0 }) {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError(404, 'TICKET_NOT_FOUND', 'Ticket not found');
  }
  if (ticket.status === 'cancelled') {
    throw new AppError(400, 'TICKET_CANCELLED', 'Cannot generate a bill for a cancelled ticket');
  }
  if (!ticket.lines.length) {
    throw new AppError(400, 'EMPTY_TICKET', 'Cannot generate a bill for an empty ticket');
  }

  const existing = await Bill.findOne({ ticketId });
  if (existing) {
    throw new AppError(409, 'BILL_ALREADY_EXISTS', 'A bill already exists for this ticket');
  }

  const subtotal = calculateTicketSubtotal(ticket);
  if (discount > subtotal + taxAmount) {
    throw new AppError(400, 'INVALID_DISCOUNT', 'Discount cannot exceed subtotal plus tax');
  }

  const total = subtotal + taxAmount - discount;
  try {
    return await Bill.create({
      ticketId,
      subtotal,
      taxAmount,
      discount,
      total,
      splits: [{ label: 'Full Bill', amount: total, paid: false }],
      status: 'open',
    });
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(409, 'BILL_ALREADY_EXISTS', 'A bill already exists for this ticket');
    }
    throw err;
  }
}

/**
 * Fetch all bills newest first (for the Billing list screen).
 */
async function listBills() {
  return Bill.find()
    .populate({
      path: 'ticketId',
      populate: { path: 'tableId', select: 'number' },
    })
    .sort({ createdAt: -1 });
}

/**
 * Fetch a single bill by ID.
 */
async function getBillById(billId) {
  const bill = await Bill.findById(billId).populate('ticketId');
  if (!bill) {
    throw new AppError(404, 'BILL_NOT_FOUND', 'Bill not found');
  }
  return bill;
}

/**
 * Split a bill equally or by item/custom amounts in integer paise.
 * Uses an atomic status check so concurrent payments cannot race with splitting.
 */
async function splitBill({ billId, mode, count, splits }) {
  const bill = await Bill.findById(billId);
  if (!bill) {
    throw new AppError(404, 'BILL_NOT_FOUND', 'Bill not found');
  }
  if (bill.status !== 'open') {
    throw new AppError(409, 'BILL_ALREADY_LOCKED', 'Cannot split a bill after payments have started');
  }

  let nextSplits;
  if (mode === 'equal') {
    nextSplits = buildEqualSplits(bill.total, count);
  } else {
    const actualSum = splits.reduce((sum, entry) => sum + entry.amount, 0);
    if (actualSum !== bill.total) {
      throw new AppError(
        422,
        'SPLIT_MISMATCH',
        `Split total (${actualSum} paise) must equal bill total (${bill.total} paise)`,
        { expectedTotal: bill.total, actualSum }
      );
    }
    nextSplits = splits.map((entry) => ({
      label: entry.label,
      amount: entry.amount,
      paid: false,
    }));
  }

  const updated = await Bill.findOneAndUpdate(
    { _id: billId, status: 'open' },
    { $set: { splits: nextSplits } },
    { new: true }
  );
  if (!updated) {
    throw new AppError(409, 'BILL_ALREADY_LOCKED', 'Cannot split a bill after payments have started');
  }
  return updated;
}

module.exports = {
  calculateTicketSubtotal,
  buildEqualSplits,
  createBillForTicket,
  listBills,
  getBillById,
  splitBill,
};
