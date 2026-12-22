const { z } = require('zod');
const { INGREDIENT_UNITS } = require('../models/Ingredient');

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

const idParamSchema = z
  .object({
    id: objectIdString,
  })
  .strict();

const createIngredientSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    unit: z.enum(INGREDIENT_UNITS),
    quantity: z.number().min(0).default(0),
    lowStockThreshold: z.number().min(0).default(0),
  })
  .strict();

const updateStockSchema = z
  .object({
    quantity: z.number().min(0).optional(),
    delta: z.number().optional(),
    lowStockThreshold: z.number().min(0).optional(),
  })
  .strict()
  .refine((data) => data.quantity !== undefined || data.delta !== undefined || data.lowStockThreshold !== undefined, {
    message: 'Provide at least one of quantity, delta, or lowStockThreshold',
  });

module.exports = {
  idParamSchema,
  createIngredientSchema,
  updateStockSchema,
};
