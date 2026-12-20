const mongoose = require('mongoose');

// Allowed kitchen line stages (enforced in service layer: new -> preparing -> ready -> served).
const LINE_STATUSES = ['new', 'preparing', 'ready', 'served'];
const TICKET_STATUSES = ['open', 'in_progress', 'ready', 'served', 'settled', 'cancelled'];

// Audit trail entry recording who changed a status and when.
const historyEntrySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const selectedModifierSchema = new mongoose.Schema(
  {
    groupName: { type: String, required: true, trim: true },
    optionLabel: { type: String, required: true, trim: true },
    extraPrice: { type: Number, required: true, default: 0, min: 0 }, // integer paise
  },
  { _id: false }
);

const ticketLineSchema = new mongoose.Schema(
  {
    menuItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: true,
    },
    // Snapshot name & price at order time so later menu edits never alter old bills.
    nameSnapshot: { type: String, required: true, trim: true },
    priceSnapshot: { type: Number, required: true, min: 0 }, // integer paise (unit base price)
    quantity: { type: Number, required: true, min: 1 },
    modifiers: { type: [selectedModifierSchema], default: [] },
    lineStatus: {
      type: String,
      enum: LINE_STATUSES,
      default: 'new',
      required: true,
    },
    lineHistory: { type: [historyEntrySchema], default: [] },
  },
  { _id: true }
);

const ticketSchema = new mongoose.Schema(
  {
    tableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Table',
      required: true,
      index: true,
    },
    waiterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    lines: { type: [ticketLineSchema], default: [] },
    status: {
      type: String,
      enum: TICKET_STATUSES,
      default: 'open',
      required: true,
      index: true,
    },
    statusHistory: { type: [historyEntrySchema], default: [] },
    notes: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Ticket', ticketSchema);
module.exports.LINE_STATUSES = LINE_STATUSES;
module.exports.TICKET_STATUSES = TICKET_STATUSES;

