import { requestJson } from "@/lib/services/api-client";
import { normalizeOrderTicket } from "@/lib/services/order-service";
import { isValidStatusTransition, type OrderStatus, type OrderTicket } from "@/types/order";

export async function fetchKitchenOrders(): Promise<OrderTicket[]> {
  const data = await requestJson<unknown>("/api/kitchen");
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
  nextStatus: OrderStatus
): Promise<OrderTicket> {
  if (!isValidStatusTransition(currentStatus, nextStatus)) {
    throw new Error(
      `Invalid status transition from "${currentStatus}" to "${nextStatus}".`
    );
  }

  const data = await requestJson<unknown>(
    `/api/kitchen/${encodeURIComponent(orderId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status: nextStatus }),
    }
  );
  return normalizeOrderTicket(data);
}
