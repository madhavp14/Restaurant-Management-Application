const { Bill, Payment, Ticket, Table } = require('../models');
const AppError = require('../utils/AppError');

/**
 * Record a sandbox payment against a specific bill split.
 * Atomically claims the split first to prevent duplicate charges under concurrent requests.
 */
async function recordPayment({ billId, splitIndex = 0, amount, method, reference = '', userId }) {
  const bill = await Bill.findById(billId);
  if (!bill) {
    throw new AppError(404, 'BILL_NOT_FOUND', 'Bill not found');
  }
  if (bill.status === 'paid') {
    throw new AppError(409, 'BILL_ALREADY_PAID', 'Bill is already fully paid');
  }
  if (splitIndex < 0 || splitIndex >= bill.splits.length) {
    throw new AppError(400, 'INVALID_SPLIT_INDEX', `Invalid splitIndex ${splitIndex}`);
  }

  const targetSplit = bill.splits[splitIndex];
  if (targetSplit.paid) {
    throw new AppError(409, 'SPLIT_ALREADY_PAID', `Split ${splitIndex} is already paid`);
  }
  if (amount !== targetSplit.amount) {
    throw new AppError(
      422,
      'PAYMENT_AMOUNT_MISMATCH',
      `Payment amount (${amount} paise) must match split amount (${targetSplit.amount} paise)`,
      { expectedAmount: targetSplit.amount, actualAmount: amount }
    );
  }

  // Atomically mark this split as paid so concurrent requests cannot double-pay it.
  const claimedBill = await Bill.findOneAndUpdate(
    {
      _id: billId,
      status: { $ne: 'paid' },
      [`splits.${splitIndex}.paid`]: false,
    },
    { $set: { [`splits.${splitIndex}.paid`]: true } },
    { new: true }
  );

  if (!claimedBill) {
    throw new AppError(409, 'SPLIT_ALREADY_PAID', `Split ${splitIndex} is already paid`);
  }

  const allPaid = claimedBill.splits.every((s) => s.paid);
  const nextStatus = allPaid ? 'paid' : 'partially_paid';
  if (claimedBill.status !== nextStatus) {
    claimedBill.status = nextStatus;
    await claimedBill.save();
  }

  const now = new Date();
  const payment = await Payment.create({
    billId: claimedBill._id,
    splitIndex,
    amount,
    method,
    reference,
    paidAt: now,
    recordedBy: userId,
  });

  if (allPaid) {
    const ticket = await Ticket.findById(claimedBill.ticketId);
    if (ticket && ticket.status !== 'settled') {
      ticket.status = 'settled';
      ticket.statusHistory.push({ status: 'settled', changedBy: userId, at: now });
      await ticket.save();

      await Table.findByIdAndUpdate(ticket.tableId, {
        status: 'free',
        currentTicketId: null,
      });
    }
  }

  return { payment, bill: claimedBill };
}

/**
 * List recorded payments with optional filters and pagination.
 */
async function listPayments({ billId, method, from, to, page = 1, limit = 50 }) {
  const filter = {};
  if (billId) filter.billId = billId;
  if (method) filter.method = method;
  if (from || to) {
    filter.paidAt = {};
    if (from) filter.paidAt.$gte = new Date(from);
    if (to) filter.paidAt.$lte = new Date(to);
  }

  const skip = (page - 1) * limit;
  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('recordedBy', 'name role')
      .sort({ paidAt: -1 })
      .skip(skip)
      .limit(limit),
    Payment.countDocuments(filter),
  ]);

  return { payments, pagination: { page, limit, total } };
}

module.exports = { recordPayment, listPayments };
