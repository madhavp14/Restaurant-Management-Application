import { sumPaise } from "@/lib/money";
import { requestJson } from "@/lib/services/api-client";
import type {
  CreateOrderInput,
  OrderItem,
  OrderItemModifier,
  OrderMenuItem,
  OrderStatus,
  OrderTableOption,
  OrderTicket,
  StatusHistoryEntry,
  TicketSocketEventPayload,
} from "@/types/order";

function normalizeStatus(raw: unknown): OrderStatus {
  if (typeof raw !== "string") {
    return "new";
  }
  const normalized = raw.toLowerCase();
  if (normalized === "queued" || normalized === "new" || normalized === "open") {
    return "new";
  }
  if (normalized === "preparing" || normalized === "in_progress") {
    return "preparing";
  }
  if (normalized === "ready") {
    return "ready";
  }
  if (normalized === "served" || normalized === "settled") {
    return "served";
  }
  return "new";
}

function toIntPaise(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  return 0;
}

function normalizeModifiers(raw: unknown): OrderItemModifier[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
    .map((entry) => ({
      groupName: typeof entry.groupName === "string" ? entry.groupName : undefined,
      name: String(entry.optionLabel ?? entry.name ?? "Modifier"),
      pricePaise: toIntPaise(
        entry.pricePaise ?? entry.extraPrice ?? entry.priceDelta ?? entry.price
      ),
    }));
}

function normalizeOrderItem(raw: Record<string, unknown>, fallbackStatus: OrderStatus): OrderItem {
  const id = String(raw._id ?? raw.id ?? "");
  const menuItemId = String(raw.menuItemId ?? raw.menuItem ?? id);
  const nameSnapshot = String(raw.nameSnapshot ?? raw.name ?? "Menu Item");
  const quantity = Math.max(1, Math.trunc(Number(raw.quantity ?? 1)) || 1);
  const priceSnapshotPaise = toIntPaise(
    raw.priceSnapshotPaise ?? raw.priceSnapshot ?? raw.pricePaise ?? raw.price
  );
  const itemStatusRaw = raw.lineStatus ?? raw.status;

  return {
    id,
    menuItemId,
    nameSnapshot,
    quantity,
    priceSnapshotPaise,
    modifiers: normalizeModifiers(raw.modifiers),
    notes: typeof raw.notes === "string" ? raw.notes : undefined,
    status: itemStatusRaw ? normalizeStatus(itemStatusRaw) : fallbackStatus,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
  };
}

function normalizeStatusHistory(raw: unknown): StatusHistoryEntry[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
    .map((entry) => ({
      status: normalizeStatus(entry.status),
      changedAt: String(entry.changedAt ?? entry.at ?? entry.timestamp ?? new Date().toISOString()),
      changedBy: typeof entry.changedBy === "string" ? entry.changedBy : undefined,
    }));
}

function unwrapTicket(data: unknown): unknown {
  if (data && typeof data === "object" && "ticket" in (data as Record<string, unknown>)) {
    return (data as Record<string, unknown>).ticket;
  }
  return data;
}

export function normalizeOrderTicket(raw: unknown): OrderTicket {
  const record = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const id = String(record._id ?? record.id ?? "");
  const rawStatus = typeof record.status === "string" ? record.status.toLowerCase() : undefined;
  const status = normalizeStatus(record.status);

  const rawItems = Array.isArray(record.items)
    ? record.items
    : Array.isArray(record.lines)
      ? record.lines
      : [];

  const items = rawItems
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
    .map((entry) => normalizeOrderItem(entry, status));

  const computedTotal = sumPaise(
    items.map((item) => {
      const modifiersTotal = sumPaise(item.modifiers.map((mod) => mod.pricePaise));
      return (item.priceSnapshotPaise + modifiersTotal) * item.quantity;
    })
  );

  const tableObj =
    record.table && typeof record.table === "object"
      ? (record.table as Record<string, unknown>)
      : record.tableId && typeof record.tableId === "object"
        ? (record.tableId as Record<string, unknown>)
        : null;

  const tableId =
    typeof record.tableId === "string"
      ? record.tableId
      : String(tableObj?._id ?? tableObj?.id ?? "");
  const tableNumber = String(
    record.tableNumber ??
      tableObj?.number ??
      tableObj?.label ??
      (tableId ? tableId.slice(-4).toUpperCase() : "?")
  );

  const waiterObj =
    record.waiter && typeof record.waiter === "object"
      ? (record.waiter as Record<string, unknown>)
      : record.waiterId && typeof record.waiterId === "object"
        ? (record.waiterId as Record<string, unknown>)
        : null;

  const createdAt = String(record.createdAt ?? new Date().toISOString());
  const updatedAt = String(record.updatedAt ?? createdAt);

  return {
    id,
    ticketNumber: String(record.ticketNumber ?? record.code ?? (id ? id.slice(-6).toUpperCase() : "ORD")),
    tableId,
    tableNumber,
    waiterId:
      typeof record.waiterId === "string"
        ? record.waiterId
        : waiterObj
          ? String(waiterObj._id ?? waiterObj.id ?? "")
          : undefined,
    waiterName:
      typeof record.waiterName === "string"
        ? record.waiterName
        : waiterObj
          ? String(waiterObj.name ?? "")
          : undefined,
    status,
    rawStatus,
    items,
    totalPaise: toIntPaise(record.totalPaise ?? record.total) || computedTotal,
    notes: typeof record.notes === "string" ? record.notes : undefined,
    statusHistory: normalizeStatusHistory(record.statusHistory),
    createdAt,
    updatedAt,
  };
}

export function normalizeTicketSocketPayload(raw: unknown): TicketSocketEventPayload | null {
  if (!raw || typeof raw !== "object") {
    return null;
  }
  const record = raw as Record<string, unknown>;
  const ticketSource = record.ticket && typeof record.ticket === "object" ? record.ticket : record;
  const ticket = normalizeOrderTicket(ticketSource);
  if (!ticket.id) {
    return null;
  }

  return {
    ticket,
    changedItemId: typeof record.changedItemId === "string" ? record.changedItemId : undefined,
    changedItemName: typeof record.changedItemName === "string" ? record.changedItemName : undefined,
    previousStatus: record.previousStatus ? normalizeStatus(record.previousStatus) : undefined,
  };
}

export async function fetchOrders(status?: OrderStatus): Promise<OrderTicket[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  const data = await requestJson<unknown>(`/api/tickets${query}`);
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).tickets)
      ? ((data as Record<string, unknown>).tickets as unknown[])
      : [];

  return list.map(normalizeOrderTicket);
}

export async function fetchOrderById(orderId: string): Promise<OrderTicket> {
  const data = await requestJson<unknown>(`/api/tickets/${encodeURIComponent(orderId)}`);
  return normalizeOrderTicket(unwrapTicket(data));
}

export async function createOrder(payload: CreateOrderInput): Promise<OrderTicket> {
  const data = await requestJson<unknown>("/api/tickets", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return normalizeOrderTicket(unwrapTicket(data));
}

export async function addOrderLines(
  ticketId: string,
  lines: CreateOrderInput["lines"]
): Promise<OrderTicket> {
  const data = await requestJson<unknown>(`/api/tickets/${encodeURIComponent(ticketId)}/lines`, {
    method: "POST",
    body: JSON.stringify({ lines }),
  });
  return normalizeOrderTicket(unwrapTicket(data));
}

export async function fetchOrderMenuOptions(): Promise<OrderMenuItem[]> {
  const data = await requestJson<unknown>("/api/menu");
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).items)
      ? ((data as Record<string, unknown>).items as unknown[])
      : [];

  return list
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
    .map((entry) => ({
      id: String(entry._id ?? entry.id ?? ""),
      name: String(entry.name ?? "Item"),
      category: String(entry.category ?? "General"),
      pricePaise: toIntPaise(entry.pricePaise ?? entry.price),
      isAvailable: entry.isAvailable !== false,
      modifierGroups: Array.isArray(entry.modifierGroups)
        ? entry.modifierGroups
            .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === "object"))
            .map((g) => ({
              name: String(g.name ?? "Options"),
              required: Boolean(g.required),
              multiSelect: Boolean(g.multiSelect),
              options: Array.isArray(g.options)
                ? g.options
                    .filter((o): o is Record<string, unknown> => Boolean(o && typeof o === "object"))
                    .map((o, idx) => ({
                      id: String(o._id ?? o.id ?? `opt-${idx + 1}`),
                      name: String(o.label ?? o.name ?? "Option"),
                      pricePaise: toIntPaise(o.pricePaise ?? o.extraPrice ?? o.price),
                    }))
                : [],
            }))
        : [],
    }));
}

export async function fetchOrderTableOptions(): Promise<OrderTableOption[]> {
  const data = await requestJson<unknown>("/api/tables");
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).tables)
      ? ((data as Record<string, unknown>).tables as unknown[])
      : [];

  return list
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
    .map((entry) => ({
      id: String(entry._id ?? entry.id ?? ""),
      number: String(entry.number ?? entry.tableNumber ?? entry.label ?? ""),
      capacity: typeof entry.capacity === "number" ? entry.capacity : undefined,
      status: (typeof entry.status === "string" ? entry.status : "available") as OrderTableOption["status"],
      currentTicketId:
        typeof entry.currentTicketId === "string"
          ? entry.currentTicketId
          : entry.currentTicketId && typeof entry.currentTicketId === "object"
            ? String((entry.currentTicketId as Record<string, unknown>)._id ?? "")
            : null,
    }));
}
