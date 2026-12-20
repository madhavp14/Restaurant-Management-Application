// Barrel export for all 8 Mongoose models so services can import from `../models`.
const User = require('./User');
const MenuItem = require('./MenuItem');
const Table = require('./Table');
const Reservation = require('./Reservation');
const Ticket = require('./Ticket');
const Bill = require('./Bill');
const Payment = require('./Payment');
const Ingredient = require('./Ingredient');

module.exports = {
  User,
  MenuItem,
  Table,
  Reservation,
  Ticket,
  Bill,
  Payment,
  Ingredient,
};

