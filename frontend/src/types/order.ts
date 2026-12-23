import { z } from "zod";

export const ORDER_STATUSES = ["new", "preparing", "ready", "served"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const NEXT_ORDER_STATUS: Record<OrderStatus, OrderStatus | null> = {
  new: "preparing",
  preparing: "ready",
  ready: "served",
  served: null,
};

export function getNextOrderStatus(current: OrderStatus): OrderStatus | null {
  return NEXT_ORDER_STATUS[current];
}

export function isValidStatusTransition(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT_ORDER_STATUS[from] === to;
}

export interface OrderItemModifier {
  groupName?: string;
  name: string;
  pricePaise: number;
}

export interface OrderItem {
  id: string;
  menuItemId: string;
  nameSnapshot: string;
  quantity: number;
  priceSnapshotPaise: number;
  modifiers: OrderItemModifier[];
  notes?: string;
  status: OrderStatus;
  updatedAt?: string;
}

export interface StatusHistoryEntry {
  status: OrderStatus;
  changedAt: string;
  changedBy?: string;
}

export interface OrderTicket {
  id: string;
  ticketNumber: string;
  tableId: string;
  tableNumber: string;
  waiterId?: string;
  waiterName?: string;
  status: OrderStatus;
  rawStatus?: string;
  items: OrderItem[];
  totalPaise: number;
  notes?: string;
  statusHistory: StatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface OrderMenuModifierOption {
  id: string;
  name: string;
  pricePaise: number;
}

export interface OrderMenuModifierGroup {
  name: string;
  required?: boolean;
  multiSelect?: boolean;
  options: OrderMenuModifierOption[];
}

export interface OrderMenuItem {
  id: string;
  name: string;
  category: string;
  pricePaise: number;
  isAvailable: boolean;
  modifierGroups?: OrderMenuModifierGroup[];
}

export interface OrderTableOption {
  id: string;
  number: string;
  capacity?: number;
  status: "available" | "free" | "reserved" | "occupied" | "needs_cleaning";
  currentTicketId?: string | null;
}

export const createOrderLineSchema = z.object({
  menuItemId: z.string().min(1, "Select a menu item"),
  quantity: z.number().int().min(1, "Quantity must be at least 1").max(99),
  modifiers: z
    .array(
      z.object({
        groupName: z.string().min(1),
        optionLabel: z.string().min(1),
      })
    )
    .default([]),
});

export const createOrderSchema = z.object({
  tableId: z.string().min(1, "Select a table before placing an order"),
  lines: z
    .array(createOrderLineSchema)
    .min(1, "Add at least one available menu item"),
  notes: z.string().max(500).optional(),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export interface TicketSocketEventPayload {
  ticket: OrderTicket;
  changedItemId?: string;
  changedItemName?: string;
  previousStatus?: OrderStatus;
}
