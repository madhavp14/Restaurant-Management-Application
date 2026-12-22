// Ingredient schema: tracks kitchen stock levels and low-stock alert thresholds.
const mongoose = require('mongoose');

const INGREDIENT_UNITS = ['g', 'ml', 'pcs'];

const ingredientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true, maxlength: 100 },
    unit: { type: String, enum: INGREDIENT_UNITS, required: true },
    quantity: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Ingredient', ingredientSchema);
module.exports.INGREDIENT_UNITS = INGREDIENT_UNITS;

