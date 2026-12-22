const mongoose = require('mongoose');

const RESERVATION_STATUSES = ['booked', 'seated', 'cancelled', 'no_show'];

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: RESERVATION_STATUSES, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const reservationSchema = new mongoose.Schema(
  {
    tableId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Table',
      required: true,
      index: true,
    },
    customerName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    dateTime: { type: Date, required: true, index: true },
    partySize: { type: Number, required: true, min: 1, max: 30 },
    status: {
      type: String,
      enum: RESERVATION_STATUSES,
      default: 'booked',
      required: true,
      index: true,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    statusHistory: { type: [statusHistorySchema], default: [] },
  },
  { timestamps: true }
);

// Compound index speeds up the 90-minute overlap conflict check per table.
reservationSchema.index({ tableId: 1, dateTime: 1, status: 1 });

module.exports = mongoose.model('Reservation', reservationSchema);
module.exports.RESERVATION_STATUSES = RESERVATION_STATUSES;

