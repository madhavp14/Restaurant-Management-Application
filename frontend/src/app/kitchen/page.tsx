"use client";

import { useCallback, useContext, useEffect, useMemo, useState } from "react";
import { KitchenBoard } from "@/components/kitchen/KitchenBoard";
import { StaffShell } from "@/components/layout/StaffShell";
import { Button } from "@/components/ui";
import { AuthContext } from "@/context/AuthContext";
import { useSocket } from "@/hooks/useSocket";
import {
  advanceKitchenOrderStatus,
  fetchKitchenOrders,
} from "@/lib/services/kitchen-service";
import { fetchOrderTableOptions } from "@/lib/services/order-service";
import {
  isValidStatusTransition,
  type OrderStatus,
  type OrderTicket,
} from "@/types/order";

function resolveTableNumbers(
  list: OrderTicket[],
  tableMap: Record<string, string>
): OrderTicket[] {
  return list.map((order) => {
    const mapped = tableMap[order.tableId];
    if (mapped) {
      return { ...order, tableNumber: mapped };
    }
    return order;
  });
}

function isFallbackTableNumber(tableId: string, tableNumber: string): boolean {
  return !tableNumber || tableNumber === "?" || (Boolean(tableId) && tableNumber === tableId.slice(-4).toUpperCase());
}

function upsertOrder(
  list: OrderTicket[],
  incoming: OrderTicket,
  tableMap: Record<string, string> = {}
): OrderTicket[] {
  const mappedTable = tableMap[incoming.tableId];
  const normalizedIncoming: OrderTicket = mappedTable
    ? { ...incoming, tableNumber: mappedTable }
    : incoming;

  const index = list.findIndex((item) => item.id === normalizedIncoming.id);
  if (index === -1) {
    return [normalizedIncoming, ...list];
  }
  const existing = list[index];
  const merged: OrderTicket = {
    ...normalizedIncoming,
    tableNumber:
      !mappedTable &&
      !isFallbackTableNumber(existing.tableId, existing.tableNumber) &&
      isFallbackTableNumber(normalizedIncoming.tableId, normalizedIncoming.tableNumber)
        ? existing.tableNumber
        : normalizedIncoming.tableNumber,
    waiterName: normalizedIncoming.waiterName || existing.waiterName,
  };
  const next = [...list];
  next[index] = merged;
  return next;
}

export default function KitchenPage() {
  const auth = useContext(AuthContext);
  const [orders, setOrders] = useState<OrderTicket[]>([]);
  const [tableMap, setTableMap] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [transitionError, setTransitionError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setError(null);
    try {
      const [data, tables] = await Promise.all([
        fetchKitchenOrders(),
        fetchOrderTableOptions().catch(() => []),
      ]);
      const nextMap: Record<string, string> = {};
      for (const tbl of tables) {
        if (tbl.id && tbl.number) nextMap[tbl.id] = tbl.number;
      }
      setTableMap((prev) => ({ ...prev, ...nextMap }));
      setOrders(resolveTableNumbers(data, nextMap));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load kitchen queue."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshQueue = useCallback(async () => {
    setIsLoading(true);
    await loadQueue();
  }, [loadQueue]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchKitchenOrders(), fetchOrderTableOptions().catch(() => [])])
      .then(([data, tables]) => {
        if (active) {
          const nextMap: Record<string, string> = {};
          for (const tbl of tables) {
            if (tbl.id && tbl.number) nextMap[tbl.id] = tbl.number;
          }
          setTableMap(nextMap);
          setOrders(resolveTableNumbers(data, nextMap));
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load kitchen queue."
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useSocket({
    joinKitchen: true,
    waiterId: auth?.user?.id,
    onTicketNew: ({ ticket }) => {
      setOrders((prev) => upsertOrder(prev, ticket, tableMap));
    },
    onTicketUpdated: ({ ticket }) => {
      setOrders((prev) => upsertOrder(prev, ticket, tableMap));
    },
    onPoll: loadQueue,
  });

  const queueCounts = useMemo(() => {
    let newCount = 0;
    let preparingCount = 0;
    let readyCount = 0;
    for (const order of orders) {
      if (order.status === "new") newCount += 1;
      else if (order.status === "preparing") preparingCount += 1;
      else if (order.status === "ready") readyCount += 1;
    }
    return {
      active: newCount + preparingCount + readyCount,
      newCount,
      preparingCount,
      readyCount,
    };
  }, [orders]);

  const handleTransition = async (
    orderId: string,
    currentStatus: OrderStatus,
    nextStatus: OrderStatus
  ) => {
    if (!isValidStatusTransition(currentStatus, nextStatus)) {
      setTransitionError(
        `Invalid transition from ${currentStatus} to ${nextStatus}.`
      );
      return;
    }

    setTransitionError(null);
    setUpdatingOrderId(orderId);
    try {
      const updated = await advanceKitchenOrderStatus(
        orderId,
        currentStatus,
        nextStatus
      );
      setOrders((prev) => upsertOrder(prev, updated, tableMap));
    } catch (err) {
      setTransitionError(
        err instanceof Error ? err.message : "Failed to advance order status."
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  return (
    <StaffShell>
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="flex flex-col gap-4 border-b border-[#f0ede8] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
              Kitchen Display System
            </h1>
            <p className="mt-1 text-sm text-[#5c5955]">
              <span className="font-mono font-semibold tabular-nums text-[#141413]">
                {queueCounts.active} active
              </span>{" "}
              · {queueCounts.newCount} new · {queueCounts.preparingCount} preparing ·{" "}
              {queueCounts.readyCount} ready for pass
            </p>
          </div>

          <Button variant="secondary" onClick={() => void refreshQueue()}>
            Refresh Queue
          </Button>
        </header>

        <KitchenBoard
          orders={orders}
          isLoading={isLoading}
          error={error}
          updatingOrderId={updatingOrderId}
          transitionError={transitionError}
          onRetry={() => void refreshQueue()}
          onTransition={handleTransition}
        />
      </div>
    </StaffShell>
  );
}
