// Table schema: tracks physical seating capacity, live status, and active order ticket.
const mongoose = require('mongoose');

const TABLE_STATUSES = ['free', 'reserved', 'occupied', 'needs_cleaning'];

const tableSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true, unique: true, min: 1 },
    capacity: { type: Number, required: true, min: 1, max: 30 },
    status: {
      type: String,
      enum: TABLE_STATUSES,
      default: 'free',
      required: true,
      index: true,
    },
    currentTicketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Table', tableSchema);
module.exports.TABLE_STATUSES = TABLE_STATUSES;

