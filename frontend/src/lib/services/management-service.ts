import { api } from "@/lib/api";
import type {
  CreateIngredientPayload,
  CreateReservationPayload,
  CreateTablePayload,
  DailySalesRow,
  DiningTable,
  IngredientRecord,
  KitchenTimingSummary,
  MenuItemPayload,
  MenuItemRecord,
  MenuModifierGroup,
  ReservationRecord,
  ReservationStatus,
  SalesReportSummary,
  TableStatus,
  TopSellingItem,
} from "@/types/management";

function toInt(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.trunc(value);
  }
  return fallback;
}

function toNum(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  return fallback;
}

function normalizeModifierGroups(raw: unknown): MenuModifierGroup[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .filter((group): group is Record<string, unknown> => Boolean(group && typeof group === "object"))
    .map((group) => ({
      name: String(group.name ?? "Options"),
      required: Boolean(group.required),
      options: Array.isArray(group.options)
        ? group.options
            .filter((opt): opt is Record<string, unknown> => Boolean(opt && typeof opt === "object"))
            .map((opt, idx) => ({
              id: String(opt._id ?? opt.id ?? `opt-${idx + 1}`),
              name: String(opt.name ?? "Option"),
              pricePaise: toInt(opt.pricePaise ?? opt.priceDelta ?? opt.price),
            }))
        : [],
    }));
}

export function normalizeMenuItem(raw: unknown): MenuItemRecord {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    id: String(rec._id ?? rec.id ?? ""),
    name: String(rec.name ?? "Menu Item"),
    category: String(rec.category ?? "Main"),
    description: typeof rec.description === "string" ? rec.description : undefined,
    pricePaise: toInt(rec.pricePaise ?? rec.price),
    isAvailable: rec.isAvailable !== false,
    prepTimeMins: typeof rec.prepTimeMins === "number" ? Math.trunc(rec.prepTimeMins) : undefined,
    allergens: Array.isArray(rec.allergens) ? rec.allergens.map(String) : [],
    modifierGroups: normalizeModifierGroups(rec.modifierGroups),
  };
}

export function normalizeTable(raw: unknown): DiningTable {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawStatus = typeof rec.status === "string" ? rec.status.toLowerCase() : "free";
  const status: TableStatus =
    rawStatus === "reserved" ||
    rawStatus === "occupied" ||
    rawStatus === "needs_cleaning" ||
    rawStatus === "free"
      ? rawStatus
      : "free";

  return {
    id: String(rec._id ?? rec.id ?? ""),
    number: String(rec.number ?? rec.tableNumber ?? rec.label ?? "?"),
    capacity: Math.max(1, toInt(rec.capacity, 4)),
    status,
    section: typeof rec.section === "string" ? rec.section : undefined,
  };
}

export function normalizeReservation(raw: unknown): ReservationRecord {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const tableObj =
    rec.table && typeof rec.table === "object"
      ? (rec.table as Record<string, unknown>)
      : null;
  const rawStatus =
    typeof rec.status === "string" ? rec.status.toLowerCase() : "confirmed";
  const status: ReservationStatus =
    rawStatus === "seated" ||
    rawStatus === "cancelled" ||
    rawStatus === "completed" ||
    rawStatus === "confirmed"
      ? rawStatus
      : "confirmed";

  const tableId = String(rec.tableId ?? tableObj?._id ?? tableObj?.id ?? "");
  const tableNumber = String(
    rec.tableNumber ?? tableObj?.number ?? tableObj?.label ?? (tableId || "?")
  );

  return {
    id: String(rec._id ?? rec.id ?? ""),
    guestName: String(rec.guestName ?? rec.customerName ?? "Guest"),
    guestPhone:
      typeof rec.guestPhone === "string"
        ? rec.guestPhone
        : typeof rec.phone === "string"
          ? rec.phone
          : undefined,
    partySize: Math.max(1, toInt(rec.partySize, 2)),
    reservationTime: String(
      rec.reservationTime ?? rec.reservedFor ?? rec.createdAt ?? new Date().toISOString()
    ),
    tableId,
    tableNumber,
    status,
    notes: typeof rec.notes === "string" ? rec.notes : undefined,
  };
}

export function normalizeIngredient(raw: unknown): IngredientRecord {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    id: String(rec._id ?? rec.id ?? ""),
    name: String(rec.name ?? "Ingredient"),
    unit: String(rec.unit ?? "unit"),
    quantity: toNum(rec.quantity ?? rec.currentStock),
    lowStockThreshold: toNum(rec.lowStockThreshold ?? rec.reorderThreshold ?? 5),
    updatedAt: typeof rec.updatedAt === "string" ? rec.updatedAt : undefined,
  };
}

function extractArray(data: unknown, keys: string[]): unknown[] {
  if (Array.isArray(data)) {
    return data;
  }
  if (data && typeof data === "object") {
    const rec = data as Record<string, unknown>;
    for (const key of keys) {
      if (Array.isArray(rec[key])) {
        return rec[key] as unknown[];
      }
    }
  }
  return [];
}

export async function fetchMenuItems(): Promise<MenuItemRecord[]> {
  const data = await api.get<unknown>("/api/menu");
  return extractArray(data, ["items", "menu"]).map(normalizeMenuItem);
}

export async function createMenuItem(payload: MenuItemPayload): Promise<MenuItemRecord> {
  const data = await api.post<unknown>("/api/menu", payload);
  return normalizeMenuItem(data);
}

export async function updateMenuItem(
  id: string,
  payload: MenuItemPayload
): Promise<MenuItemRecord> {
  const data = await api.put<unknown>(`/api/menu/${encodeURIComponent(id)}`, payload);
  return normalizeMenuItem(data);
}

export async function toggleMenuItemAvailability(
  id: string,
  isAvailable: boolean
): Promise<MenuItemRecord> {
  const data = await api.patch<unknown>(
    `/api/menu/${encodeURIComponent(id)}/availability`,
    { isAvailable }
  );
  return normalizeMenuItem(data);
}

export async function deleteMenuItem(id: string): Promise<void> {
  await api.delete<unknown>(`/api/menu/${encodeURIComponent(id)}`);
}

export async function fetchTables(): Promise<DiningTable[]> {
  const data = await api.get<unknown>("/api/tables");
  return extractArray(data, ["tables"]).map(normalizeTable);
}

export async function createTable(payload: CreateTablePayload): Promise<DiningTable> {
  const data = await api.post<unknown>("/api/tables", payload);
  return normalizeTable(data);
}

export async function updateTableStatus(
  id: string,
  status: TableStatus
): Promise<DiningTable> {
  const data = await api.patch<unknown>(
    `/api/tables/${encodeURIComponent(id)}/status`,
    { status }
  );
  return normalizeTable(data);
}

export async function fetchReservations(params?: {
  date?: string;
  status?: ReservationStatus;
}): Promise<ReservationRecord[]> {
  const search = new URLSearchParams();
  if (params?.date) search.set("date", params.date);
  if (params?.status) search.set("status", params.status);
  const query = search.toString() ? `?${search.toString()}` : "";
  const data = await api.get<unknown>(`/api/reservations${query}`);
  return extractArray(data, ["reservations"]).map(normalizeReservation);
}

export async function createReservation(
  payload: CreateReservationPayload
): Promise<ReservationRecord> {
  const data = await api.post<unknown>("/api/reservations", payload);
  return normalizeReservation(data);
}

export async function updateReservationStatus(
  id: string,
  status: ReservationStatus
): Promise<ReservationRecord> {
  const data = await api.patch<unknown>(
    `/api/reservations/${encodeURIComponent(id)}`,
    { status }
  );
  return normalizeReservation(data);
}

export async function seatReservation(id: string): Promise<ReservationRecord> {
  const data = await api.post<unknown>(
    `/api/reservations/${encodeURIComponent(id)}/seat`
  );
  return normalizeReservation(data);
}

export async function fetchIngredients(): Promise<IngredientRecord[]> {
  const data = await api.get<unknown>("/api/ingredients");
  return extractArray(data, ["ingredients"]).map(normalizeIngredient);
}

export async function createIngredient(
  payload: CreateIngredientPayload
): Promise<IngredientRecord> {
  const data = await api.post<unknown>("/api/ingredients", payload);
  return normalizeIngredient(data);
}

export async function updateIngredientStock(
  id: string,
  quantity: number
): Promise<IngredientRecord> {
  const data = await api.patch<unknown>(
    `/api/ingredients/${encodeURIComponent(id)}/stock`,
    { quantity }
  );
  return normalizeIngredient(data);
}

export async function fetchSalesReport(
  from: string,
  to: string
): Promise<SalesReportSummary> {
  const search = new URLSearchParams();
  if (from) search.set("from", from);
  if (to) search.set("to", to);
  const query = search.toString() ? `?${search.toString()}` : "";
  const data = await api.get<unknown>(`/api/reports/sales${query}`);

  const rec = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const dailyRaw = extractArray(data, ["daily", "days", "series"]);
  const daily: DailySalesRow[] = dailyRaw
    .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === "object"))
    .map((row) => ({
      date: String(row.date ?? row._id ?? ""),
      orderCount: toInt(row.orderCount ?? row.orders ?? row.count),
      revenuePaise: toInt(row.revenuePaise ?? row.totalPaise ?? row.revenue),
    }));

  const computedTotalRevenue = daily.reduce((sum, row) => sum + row.revenuePaise, 0);
  const computedTotalOrders = daily.reduce((sum, row) => sum + row.orderCount, 0);
  const totalRevenuePaise =
    toInt(rec.totalRevenuePaise ?? rec.totalSalesPaise) || computedTotalRevenue;
  const totalOrders = toInt(rec.totalOrders ?? rec.orderCount) || computedTotalOrders;
  const averageTicketPaise =
    toInt(rec.averageTicketPaise) ||
    (totalOrders > 0 ? Math.trunc(totalRevenuePaise / totalOrders) : 0);

  return {
    totalRevenuePaise,
    totalOrders,
    averageTicketPaise,
    daily,
  };
}

export async function fetchTopItemsReport(
  from: string,
  to: string
): Promise<TopSellingItem[]> {
  const search = new URLSearchParams();
  if (from) search.set("from", from);
  if (to) search.set("to", to);
  const query = search.toString() ? `?${search.toString()}` : "";
  const data = await api.get<unknown>(`/api/reports/top-items${query}`);

  return extractArray(data, ["items", "topItems"])
    .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === "object"))
    .map((row, idx) => ({
      menuItemId: String(row.menuItemId ?? row._id ?? `top-${idx + 1}`),
      name: String(row.name ?? row.nameSnapshot ?? "Menu Item"),
      quantitySold: toInt(row.quantitySold ?? row.quantity ?? row.count),
      revenuePaise: toInt(row.revenuePaise ?? row.revenue ?? row.totalPaise),
    }));
}

export async function fetchKitchenTimingReport(): Promise<KitchenTimingSummary | null> {
  try {
    const data = await api.get<unknown>("/api/reports/kitchen-times");
    if (!data || typeof data !== "object") {
      return null;
    }
    const rec = data as Record<string, unknown>;
    return {
      averagePrepMins: toNum(rec.averagePrepMins ?? rec.avgPrepTimeMins),
      completedTickets: toInt(rec.completedTickets ?? rec.count),
    };
  } catch {
    return null;
  }
}
