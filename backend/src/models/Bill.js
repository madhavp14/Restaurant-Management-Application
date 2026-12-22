const mongoose = require('mongoose');

// Each bill links 1-to-1 with a ticket. All monetary amounts are stored as integer paise
// (e.g., ₹250.50 = 25050) so split totals reconcile without floating-point errors.
const BILL_STATUSES = ['open', 'partially_paid', 'paid'];

const splitEntrySchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 }, // integer paise
    paid: { type: Boolean, default: false },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
      unique: true,
    },
    subtotal: { type: Number, required: true, min: 0 }, // integer paise
    taxAmount: { type: Number, required: true, default: 0, min: 0 }, // integer paise
    discount: { type: Number, required: true, default: 0, min: 0 }, // integer paise
    total: { type: Number, required: true, min: 0 }, // integer paise
    splits: { type: [splitEntrySchema], default: [] },
    status: {
      type: String,
      enum: BILL_STATUSES,
      default: 'open',
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Bill', billSchema);
module.exports.BILL_STATUSES = BILL_STATUSES;

