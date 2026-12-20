// MenuItem schema: stores dish details, modifier groups, allergens, and ingredient recipe.
// All prices (price, extraPrice) are stored in integer paise (₹250.50 = 25050).
const mongoose = require('mongoose');

const modifierOptionSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    extraPrice: { type: Number, required: true, default: 0, min: 0 }, // integer paise
  },
  { _id: true }
);

const modifierGroupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    required: { type: Boolean, default: false },
    multiSelect: { type: Boolean, default: false },
    options: { type: [modifierOptionSchema], default: [] },
  },
  { _id: true }
);

const recipeItemSchema = new mongoose.Schema(
  {
    ingredientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ingredient',
      required: true,
    },
    qtyPerServing: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    category: { type: String, required: true, trim: true, index: true },
    price: { type: Number, required: true, min: 0 }, // integer paise
    isAvailable: { type: Boolean, default: true, index: true },
    allergens: { type: [String], default: [] },
    modifierGroups: { type: [modifierGroupSchema], default: [] },
    recipe: { type: [recipeItemSchema], default: [] },
    prepTimeMins: { type: Number, default: 15, min: 1 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MenuItem', menuItemSchema);

