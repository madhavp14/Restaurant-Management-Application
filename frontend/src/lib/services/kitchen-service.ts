import { requestJson } from "@/lib/services/api-client";
import { normalizeOrderTicket } from "@/lib/services/order-service";
import { isValidStatusTransition, type OrderStatus, type OrderTicket } from "@/types/order";

export async function fetchKitchenOrders(): Promise<OrderTicket[]> {
  const data = await requestJson<unknown>("/api/kitchen/queue");
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).orders)
      ? ((data as Record<string, unknown>).orders as unknown[])
      : data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).tickets)
        ? ((data as Record<string, unknown>).tickets as unknown[])
        : [];

  return list.map(normalizeOrderTicket);
}

export async function advanceKitchenOrderStatus(
  orderId: string,
  currentStatus: OrderStatus,
  nextStatus: OrderStatus,
  lineId?: string
): Promise<OrderTicket> {
  if (!isValidStatusTransition(currentStatus, nextStatus)) {
    throw new Error(
      `Invalid status transition from "${currentStatus}" to "${nextStatus}".`
    );
  }

  // If a specific lineId is provided, advance just that line.
  if (lineId) {
    const data = await requestJson<unknown>(
      `/api/kitchen/tickets/${encodeURIComponent(orderId)}/lines/${encodeURIComponent(lineId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      }
    );
    const ticketPayload =
      data && typeof data === "object" && "ticket" in (data as Record<string, unknown>)
        ? (data as Record<string, unknown>).ticket
        : data;
    return normalizeOrderTicket(ticketPayload);
  }

  // Otherwise advance every line on the ticket currently at `currentStatus` to match the ticket-level KDS action.
  const rawTicket = await requestJson<unknown>(`/api/tickets/${encodeURIComponent(orderId)}`);
  const ticketObj =
    rawTicket && typeof rawTicket === "object" && "ticket" in (rawTicket as Record<string, unknown>)
      ? ((rawTicket as Record<string, unknown>).ticket as Record<string, unknown>)
      : (rawTicket as Record<string, unknown>);
  const lines = Array.isArray(ticketObj?.lines) ? (ticketObj.lines as Array<Record<string, unknown>>) : [];
  const targetLines = lines.filter((line) => (line.lineStatus ?? line.status) === currentStatus);

  if (targetLines.length === 0) {
    return normalizeOrderTicket(ticketObj);
  }

  let latest: unknown = ticketObj;
  for (const line of targetLines) {
    const targetLineId = String(line._id ?? line.id ?? "");
    if (!targetLineId) continue;
    const data = await requestJson<unknown>(
      `/api/kitchen/tickets/${encodeURIComponent(orderId)}/lines/${encodeURIComponent(targetLineId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      }
    );
    latest =
      data && typeof data === "object" && "ticket" in (data as Record<string, unknown>)
        ? (data as Record<string, unknown>).ticket
        : data;
  }
  return normalizeOrderTicket(latest);
}
