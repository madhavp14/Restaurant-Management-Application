import { sumPaise } from "@/lib/money";
import { requestJson } from "@/lib/services/api-client";
import type {
  Bill,
  BillLineItem,
  BillStatus,
  PaymentMethod,
  PaymentRecord,
  SplitAllocation,
  SplitBillRequest,
  SubmitPaymentInput,
} from "@/types/billing";

function toIntPaise(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  return 0;
}

function normalizeBillStatus(raw: unknown, remainingPaise: number, paidPaise: number): BillStatus {
  if (raw === "paid" || raw === "partial" || raw === "unpaid") {
    return raw;
  }
  if (remainingPaise <= 0 && paidPaise > 0) {
    return "paid";
  }
  if (paidPaise > 0) {
    return "partial";
  }
  return "unpaid";
}

function normalizePaymentMethod(raw: unknown): PaymentMethod {
  if (raw === "cash" || raw === "card" || raw === "upi") {
    return raw;
  }
  return "cash";
}

function normalizePaymentRecord(raw: unknown): PaymentRecord {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    id: String(rec._id ?? rec.id ?? ""),
    billId: String(rec.billId ?? ""),
    splitId: typeof rec.splitId === "string" ? rec.splitId : undefined,
    payerLabel: typeof rec.payerLabel === "string" ? rec.payerLabel : undefined,
    amountPaise: toIntPaise(rec.amountPaise ?? rec.amount),
    method: normalizePaymentMethod(rec.method),
    status:
      rec.status === "pending" || rec.status === "failed" || rec.status === "completed"
        ? rec.status
        : "completed",
    reference: typeof rec.reference === "string" ? rec.reference : undefined,
    createdAt: String(rec.createdAt ?? new Date().toISOString()),
  };
}

function normalizeSplitAllocation(raw: unknown, index: number): SplitAllocation {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    id: String(rec._id ?? rec.id ?? `split-${index + 1}`),
    label: String(rec.label ?? `Guest ${index + 1}`),
    amountPaise: toIntPaise(rec.amountPaise ?? rec.amount),
    itemIds: Array.isArray(rec.itemIds) ? rec.itemIds.map(String) : undefined,
    paid: Boolean(rec.paid),
  };
}

function normalizeBillLineItem(raw: unknown, index: number): BillLineItem {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const quantity = Math.max(1, Math.trunc(Number(rec.quantity ?? 1)) || 1);
  const unitPricePaise = toIntPaise(
    rec.unitPricePaise ?? rec.priceSnapshotPaise ?? rec.priceSnapshot ?? rec.pricePaise
  );
  const modifiers = Array.isArray(rec.modifiers)
    ? rec.modifiers
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === "object"))
        .map((m) => ({
          name: String(m.name ?? "Modifier"),
          pricePaise: toIntPaise(m.pricePaise ?? m.price),
        }))
    : [];
  const modSum = sumPaise(modifiers.map((m) => m.pricePaise));
  const computedLineTotal = (unitPricePaise + modSum) * quantity;

  return {
    id: String(rec._id ?? rec.id ?? `item-${index + 1}`),
    nameSnapshot: String(rec.nameSnapshot ?? rec.name ?? "Menu Item"),
    quantity,
    unitPricePaise,
    lineTotalPaise: toIntPaise(rec.lineTotalPaise ?? rec.lineTotal) || computedLineTotal,
    modifiers,
  };
}

export function normalizeBill(raw: unknown): Bill {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const id = String(rec._id ?? rec.id ?? "");

  const itemsRaw = Array.isArray(rec.items)
    ? rec.items
    : Array.isArray(rec.lines)
      ? rec.lines
      : [];
  const items = itemsRaw.map(normalizeBillLineItem);

  const subtotalPaise =
    toIntPaise(rec.subtotalPaise ?? rec.subtotal) ||
    sumPaise(items.map((item) => item.lineTotalPaise));
  const taxPaise = toIntPaise(rec.taxPaise ?? rec.tax);
  const serviceChargePaise = toIntPaise(rec.serviceChargePaise ?? rec.serviceCharge);
  const totalPaise =
    toIntPaise(rec.totalPaise ?? rec.total) ||
    subtotalPaise + taxPaise + serviceChargePaise;

  const payments = Array.isArray(rec.payments)
    ? rec.payments.map(normalizePaymentRecord)
    : [];

  const paidFromPayments = sumPaise(
    payments.filter((p) => p.status === "completed").map((p) => p.amountPaise)
  );
  const paidPaise = toIntPaise(rec.paidPaise ?? rec.amountPaid) || paidFromPayments;
  const remainingPaise =
    typeof rec.remainingPaise === "number"
      ? Math.max(0, Math.trunc(rec.remainingPaise))
      : Math.max(0, totalPaise - paidPaise);

  const splits = Array.isArray(rec.splits)
    ? rec.splits.map(normalizeSplitAllocation)
    : [];

  const createdAt = String(rec.createdAt ?? new Date().toISOString());
  const updatedAt = String(rec.updatedAt ?? createdAt);

  return {
    id,
    billNumber: String(rec.billNumber ?? (id ? `BILL-${id.slice(-4).toUpperCase()}` : "BILL")),
    ticketId: String(rec.ticketId ?? ""),
    tableId: String(rec.tableId ?? ""),
    tableNumber: String(rec.tableNumber ?? rec.tableId ?? "?"),
    items,
    subtotalPaise,
    taxPaise,
    serviceChargePaise,
    totalPaise,
    paidPaise,
    remainingPaise,
    status: normalizeBillStatus(rec.status, remainingPaise, paidPaise),
    splits,
    payments,
    createdAt,
    updatedAt,
  };
}

export async function fetchBills(): Promise<Bill[]> {
  const data = await requestJson<unknown>("/api/bills");
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).bills)
      ? ((data as Record<string, unknown>).bills as unknown[])
      : [];
  return list.map(normalizeBill);
}

export async function fetchBillById(billId: string): Promise<Bill> {
  const data = await requestJson<unknown>(`/api/bills/${encodeURIComponent(billId)}`);
  return normalizeBill(data);
}

export async function submitBillSplit(
  billId: string,
  payload: SplitBillRequest
): Promise<Bill> {
  const totalSplits = sumPaise(payload.splits.map((split) => split.amountPaise));
  if (totalSplits <= 0) {
    throw new Error("Split total must be greater than zero");
  }

  const data = await requestJson<unknown>(
    `/api/bills/${encodeURIComponent(billId)}/split`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );
  return normalizeBill(data);
}

export async function submitPayment(
  billId: string,
  payload: SubmitPaymentInput
): Promise<{ bill?: Bill; payment: PaymentRecord }> {
  const data = await requestJson<unknown>(
    `/api/bills/${encodeURIComponent(billId)}/payments`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    }
  );

  if (data && typeof data === "object") {
    const record = data as Record<string, unknown>;
    return {
      bill: record.bill ? normalizeBill(record.bill) : undefined,
      payment: normalizePaymentRecord(record.payment ?? record),
    };
  }

  return {
    payment: normalizePaymentRecord({ billId, ...payload }),
  };
}
