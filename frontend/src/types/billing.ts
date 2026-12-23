import { z } from "zod";

export const PAYMENT_METHODS = ["cash", "card", "upi"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const BILL_STATUSES = ["unpaid", "partial", "paid"] as const;
export type BillStatus = (typeof BILL_STATUSES)[number];

export const SPLIT_MODES = ["equal", "by_item"] as const;
export type SplitMode = (typeof SPLIT_MODES)[number];

export interface BillLineItem {
  id: string;
  nameSnapshot: string;
  quantity: number;
  unitPricePaise: number;
  lineTotalPaise: number;
  modifiers?: Array<{ name: string; pricePaise: number }>;
}

export interface PaymentRecord {
  id: string;
  billId: string;
  splitId?: string;
  payerLabel?: string;
  amountPaise: number;
  method: PaymentMethod;
  status: "completed" | "pending" | "failed";
  reference?: string;
  createdAt: string;
}

export interface SplitAllocation {
  id: string;
  index: number;
  label: string;
  amountPaise: number;
  itemIds?: string[];
  paid: boolean;
}

export interface Bill {
  id: string;
  billNumber: string;
  ticketId: string;
  tableId: string;
  tableNumber: string;
  items: BillLineItem[];
  subtotalPaise: number;
  taxPaise: number;
  discountPaise: number;
  serviceChargePaise: number;
  totalPaise: number;
  paidPaise: number;
  remainingPaise: number;
  status: BillStatus;
  splits: SplitAllocation[];
  payments: PaymentRecord[];
  createdAt: string;
  updatedAt: string;
}

export const splitEntryPayloadSchema = z.object({
  label: z.string().trim().min(1, "Split label is required").max(80),
  amount: z.number().int().min(0, "Split amount must be non-negative"),
});

export const splitBillRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("equal"),
    count: z.number().int().min(1).max(50),
  }),
  z.object({
    mode: z.literal("by_item"),
    splits: z.array(splitEntryPayloadSchema).min(1, "At least one split is required"),
  }),
]);

export type SplitBillRequest = z.infer<typeof splitBillRequestSchema>;

export const submitPaymentSchema = z.object({
  splitIndex: z.number().int().min(0).default(0),
  amount: z.number().int().positive("Payment amount must be greater than zero"),
  method: z.enum(PAYMENT_METHODS),
  reference: z.string().trim().max(120).optional(),
});

export type SubmitPaymentInput = z.infer<typeof submitPaymentSchema>;
