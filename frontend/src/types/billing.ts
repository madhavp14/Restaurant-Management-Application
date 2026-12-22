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

export const splitAllocationSchema = z.object({
  label: z.string().min(1, "Split label is required").max(60),
  amountPaise: z.number().int().positive("Split amount must be greater than zero"),
  itemIds: z.array(z.string()).optional(),
});

export const splitBillRequestSchema = z.object({
  mode: z.enum(SPLIT_MODES),
  splits: z.array(splitAllocationSchema).min(1, "At least one split is required"),
});

export type SplitBillRequest = z.infer<typeof splitBillRequestSchema>;

export const submitPaymentSchema = z.object({
  amountPaise: z.number().int().positive("Payment amount must be greater than zero"),
  method: z.enum(PAYMENT_METHODS),
  splitId: z.string().optional(),
  payerLabel: z.string().max(60).optional(),
  reference: z.string().max(80).optional(),
});

export type SubmitPaymentInput = z.infer<typeof submitPaymentSchema>;
