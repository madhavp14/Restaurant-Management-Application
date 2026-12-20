// Payment schema: records each sandbox payment against a bill split (1 Bill -> * Payments).
// Amounts are stored in integer paise.
const mongoose = require('mongoose');

const PAYMENT_METHODS = ['cash', 'card', 'upi'];

const paymentSchema = new mongoose.Schema(
  {
    billId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bill',
      required: true,
      index: true,
    },
    splitIndex: { type: Number, required: true, default: 0, min: 0 },
    amount: { type: Number, required: true, min: 1 }, // integer paise
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    reference: { type: String, trim: true, default: '' },
    paidAt: { type: Date, default: Date.now },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payment', paymentSchema);
module.exports.PAYMENT_METHODS = PAYMENT_METHODS;

