import { z } from "zod";

export interface MenuModifierOption {
  id: string;
  name: string;
  pricePaise: number;
}

export interface MenuModifierGroup {
  name: string;
  required: boolean;
  options: MenuModifierOption[];
}

export interface MenuItemRecord {
  id: string;
  name: string;
  category: string;
  description?: string;
  pricePaise: number;
  isAvailable: boolean;
  prepTimeMins?: number;
  allergens: string[];
  modifierGroups: MenuModifierGroup[];
}

export const menuItemFormSchema = z.object({
  name: z.string().trim().min(2, "Item name is required").max(80),
  category: z.string().trim().min(2, "Category is required").max(40),
  description: z.string().trim().max(240).optional(),
  pricePaise: z.number().int().positive("Price must be greater than zero"),
  isAvailable: z.boolean(),
  prepTimeMins: z.number().int().min(1).max(180).optional(),
  allergens: z.array(z.string()).default([]),
  modifierGroups: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Group name is required"),
        required: z.boolean(),
        options: z
          .array(
            z.object({
              id: z.string(),
              name: z.string().trim().min(1, "Option name is required"),
              pricePaise: z.number().int().nonnegative(),
            })
          )
          .min(1, "Each modifier group needs at least one option"),
      })
    )
    .default([]),
});

export type MenuItemPayload = z.infer<typeof menuItemFormSchema>;

export const TABLE_STATUSES = [
  "free",
  "reserved",
  "occupied",
  "needs_cleaning",
] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

export interface DiningTable {
  id: string;
  number: string;
  capacity: number;
  status: TableStatus;
  section?: string;
}

export const createTableSchema = z.object({
  number: z
    .string()
    .trim()
    .regex(/^[1-9]\d*$/, "Table number must be a positive whole number"),
  capacity: z.number().int().min(1, "Capacity must be at least 1").max(30),
  section: z.string().trim().max(40).optional(),
});

export type CreateTablePayload = z.infer<typeof createTableSchema>;

export const RESERVATION_STATUSES = [
  "confirmed",
  "seated",
  "cancelled",
  "completed",
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export interface ReservationRecord {
  id: string;
  guestName: string;
  guestPhone?: string;
  partySize: number;
  reservationTime: string;
  tableId: string;
  tableNumber: string;
  status: ReservationStatus;
  notes?: string;
}

export const createReservationSchema = z.object({
  guestName: z.string().trim().min(2, "Guest name is required").max(80),
  guestPhone: z.string().trim().max(30).optional(),
  partySize: z.number().int().min(1, "Party size must be at least 1").max(24),
  reservationTime: z.string().min(1, "Reservation date and time are required"),
  tableId: z.string().min(1, "Select a dining table"),
  notes: z.string().trim().max(240).optional(),
});

export type CreateReservationPayload = z.infer<typeof createReservationSchema>;

export interface IngredientRecord {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  lowStockThreshold: number;
  updatedAt?: string;
}

export const createIngredientSchema = z.object({
  name: z.string().trim().min(2, "Ingredient name is required").max(80),
  unit: z.string().trim().min(1, "Unit is required").max(20),
  quantity: z.number().nonnegative("Stock quantity cannot be negative"),
  lowStockThreshold: z.number().nonnegative("Threshold cannot be negative"),
});

export type CreateIngredientPayload = z.infer<typeof createIngredientSchema>;

export interface DailySalesRow {
  date: string;
  orderCount: number;
  revenuePaise: number;
}

export interface SalesReportSummary {
  totalRevenuePaise: number;
  totalOrders: number;
  averageTicketPaise: number;
  daily: DailySalesRow[];
}

export interface TopSellingItem {
  menuItemId: string;
  name: string;
  quantitySold: number;
  revenuePaise: number;
}

export interface KitchenTimingSummary {
  averagePrepMins: number;
  completedTickets: number;
}
