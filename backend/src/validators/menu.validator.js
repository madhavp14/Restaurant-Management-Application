// Zod schemas for Menu API endpoints (/api/menu).
// Matches backend/src/models/MenuItem.js and uses `.strict()` to reject unknown fields.
// All monetary values (price, extraPrice) are validated as non-negative integer paise.
const { z } = require('zod');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid MongoDB ObjectId');

// Reusable :id param validator for PUT /api/menu/:id, PATCH /api/menu/:id/availability, DELETE /api/menu/:id
const menuItemIdParamsSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

// Query filters for GET /api/menu (Express delivers query values as strings)
const listMenuQuerySchema = z
  .object({
    search: z.string().trim().max(120).optional(),
    category: z.string().trim().min(1).max(60).optional(),
    isAvailable: z
      .enum(['true', 'false'])
      .transform((val) => val === 'true')
      .optional(),
  })
  .strict();

const modifierOptionSchema = z
  .object({
    label: z.string().trim().min(1).max(80),
    extraPrice: z
      .number()
      .int('extraPrice must be an integer in paise')
      .min(0)
      .optional()
      .default(0),
  })
  .strict();

const modifierGroupSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    required: z.boolean().optional().default(false),
    multiSelect: z.boolean().optional().default(false),
    options: z
      .array(modifierOptionSchema)
      .min(1, 'A modifier group must have at least one option')
      .refine(
        (options) => new Set(options.map((opt) => opt.label)).size === options.length,
        { message: 'Option labels must be unique within a modifier group' }
      ),
  })
  .strict();

const recipeItemSchema = z
  .object({
    ingredientId: objectIdSchema,
    qtyPerServing: z.number().finite().min(0),
  })
  .strict();

// Body schema for POST /api/menu (Mongoose applies defaults for omitted optional fields)
const createMenuItemSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).optional(),
    category: z.string().trim().min(1).max(60),
    price: z.number().int('price must be an integer in paise').min(0),
    isAvailable: z.boolean().optional(),
    allergens: z.array(z.string().trim().min(1).max(50)).max(20).optional(),
    modifierGroups: z
      .array(modifierGroupSchema)
      .max(20)
      .refine(
        (groups) => new Set(groups.map((group) => group.name)).size === groups.length,
        { message: 'Modifier group names must be unique within a menu item' }
      )
      .optional(),
    recipe: z.array(recipeItemSchema).max(50).optional(),
    prepTimeMins: z.number().int().min(1).max(240).optional(),
  })
  .strict();

// Body schema for PUT /api/menu/:id (rejects empty updates and unknown fields)
const updateMenuItemSchema = createMenuItemSchema
  .partial()
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

// Body schema for PATCH /api/menu/:id/availability
const updateAvailabilitySchema = z
  .object({
    isAvailable: z.boolean(),
  })
  .strict();

module.exports = {
  objectIdSchema,
  menuItemIdParamsSchema,
  listMenuQuerySchema,
  modifierOptionSchema,
  modifierGroupSchema,
  recipeItemSchema,
  createMenuItemSchema,
  updateMenuItemSchema,
  updateAvailabilitySchema,
};
