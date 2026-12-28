"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { StaffShell } from "@/components/layout/StaffShell";
import { CreateOrderDrawer } from "@/components/orders/CreateOrderDrawer";
import { OrderList } from "@/components/orders/OrderList";
import { OrderStatusBadge } from "@/components/shared/OrderStatusBadge";
import { LoadingState } from "@/components/shared/ServiceStates";
import { Button, getButtonClasses } from "@/components/ui";
import { AuthContext } from "@/context/AuthContext";
import { useSocket } from "@/hooks/useSocket";
import { formatPaise, sumPaise } from "@/lib/money";
import { ApiClientError } from "@/lib/services/api-client";
import { createBillForTicket } from "@/lib/services/billing-service";
import { advanceKitchenOrderStatus } from "@/lib/services/kitchen-service";
import { fetchOrders, fetchOrderTableOptions } from "@/lib/services/order-service";
import { ORDER_STATUSES, type OrderStatus, type OrderTicket } from "@/types/order";

const ORDER_FILTER_VALUES = ["all", ...ORDER_STATUSES] as const;
type FilterValue = (typeof ORDER_FILTER_VALUES)[number];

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

function upsertTicket(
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

const FILTER_ACCENT_BAR: Record<FilterValue, string> = {
  all: "bg-[#141413]",
  new: "bg-blue-600",
  preparing: "bg-amber-600",
  ready: "bg-green-700",
  served: "bg-[#5c5955]",
};

function OrdersPageContent() {
  const router = useRouter();
  const auth = useContext(AuthContext);
  const [orders, setOrders] = useState<OrderTicket[]>([]);
  const [tableMap, setTableMap] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useQueryState(
    "status",
    parseAsStringLiteral(ORDER_FILTER_VALUES).withDefault("all")
  );
  const [searchQuery, setSearchQuery] = useQueryState(
    "q",
    parseAsString.withDefault("")
  );
  const [selectedOrderId, setSelectedOrderId] = useQueryState(
    "orderId",
    parseAsString.withDefault("")
  );
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [isGeneratingBill, setIsGeneratingBill] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const loadOrders = useCallback(async () => {
    setError(null);
    try {
      const [data, tables] = await Promise.all([
        fetchOrders(),
        fetchOrderTableOptions().catch(() => []),
      ]);
      const nextMap: Record<string, string> = {};
      for (const tbl of tables) {
        if (tbl.id && tbl.number) nextMap[tbl.id] = tbl.number;
      }
      setTableMap((prev) => ({ ...prev, ...nextMap }));
      setOrders(resolveTableNumbers(data, nextMap));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load orders.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    setIsLoading(true);
    await loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    let active = true;
    Promise.all([fetchOrders(), fetchOrderTableOptions().catch(() => [])])
      .then(([data, tables]) => {
        if (!active) return;
        const nextMap: Record<string, string> = {};
        for (const tbl of tables) {
          if (tbl.id && tbl.number) nextMap[tbl.id] = tbl.number;
        }
        setTableMap(nextMap);
        setOrders(resolveTableNumbers(data, nextMap));
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load orders.");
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
      setOrders((prev) => upsertTicket(prev, ticket, tableMap));
    },
    onTicketUpdated: ({ ticket }) => {
      setOrders((prev) => upsertTicket(prev, ticket, tableMap));
    },
    onPoll: loadOrders,
  });

  const statusCounts = useMemo(() => {
    const counts: Record<FilterValue, number> = {
      all: orders.length,
      new: 0,
      preparing: 0,
      ready: 0,
      served: 0,
    };
    for (const order of orders) {
      counts[order.status] += 1;
    }
    return counts;
  }, [orders]);

  const activeOrders = useMemo(
    () => orders.filter((order) => order.status !== "served"),
    [orders]
  );

  const activeOrdersValuePaise = useMemo(
    () => sumPaise(activeOrders.map((order) => order.totalPaise)),
    [activeOrders]
  );

  const filteredOrders = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "all" && order.status !== statusFilter) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      const matchesMeta =
        order.ticketNumber.toLowerCase().includes(normalizedQuery) ||
        order.tableNumber.toLowerCase().includes(normalizedQuery);
      const matchesItems = order.items.some((item) =>
        item.nameSnapshot.toLowerCase().includes(normalizedQuery)
      );
      return matchesMeta || matchesItems;
    });
  }, [orders, statusFilter, searchQuery]);

  const selectedOrder = useMemo(
    () => orders.find((order) => order.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  const canAdvanceOrder = useCallback(
    (_order: OrderTicket, nextStatus: OrderStatus) => {
      const role = auth?.user?.role;
      if (!role) return true;
      if (nextStatus === "preparing" || nextStatus === "ready") {
        return role === "kitchen" || role === "manager";
      }
      if (nextStatus === "served") {
        return role === "waiter" || role === "manager";
      }
      return false;
    },
    [auth?.user?.role]
  );

  const handleAdvanceStatus = async (order: OrderTicket, nextStatus: OrderStatus) => {
    setActionError(null);
    setUpdatingOrderId(order.id);
    try {
      const updated = await advanceKitchenOrderStatus(order.id, order.status, nextStatus);
      setOrders((prev) => upsertTicket(prev, updated, tableMap));
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update order status."
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleGenerateBill = async (order: OrderTicket) => {
    setActionError(null);
    setIsGeneratingBill(true);
    try {
      const bill = await createBillForTicket(order.id);
      router.push(`/billing?billId=${encodeURIComponent(bill.id)}`);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "BILL_ALREADY_EXISTS") {
        router.push(`/billing?ticketId=${encodeURIComponent(order.id)}`);
        return;
      }
      setActionError(
        err instanceof Error ? err.message : "Could not generate bill."
      );
    } finally {
      setIsGeneratingBill(false);
    }
  };

  const activeTotalCount = activeOrders.length;
  const newPct = activeTotalCount > 0 ? Math.round((statusCounts.new / activeTotalCount) * 100) : 0;
  const prepPct =
    activeTotalCount > 0 ? Math.round((statusCounts.preparing / activeTotalCount) * 100) : 0;
  const readyPct =
    activeTotalCount > 0 ? Math.max(0, 100 - newPct - prepPct) : 0;

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#f0ede8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
            Order Management
          </h1>
          <p className="mt-1 text-sm text-[#5c5955]">
            {activeTotalCount > 0 ? (
              <>
                <span className="font-semibold text-[#141413]">
                  {activeTotalCount} active ticket{activeTotalCount === 1 ? "" : "s"}
                </span>{" "}
                on the pass · Open value{" "}
                <span className="font-mono font-semibold text-[#141413]">
                  {formatPaise(activeOrdersValuePaise)}
                </span>
              </>
            ) : (
              "No open tickets on the floor right now."
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" onClick={() => void refreshOrders()}>
            Refresh
          </Button>
          <Button variant="accent" onClick={() => setIsCreateOpen(true)}>
            New Order
          </Button>
        </div>
      </header>

      <section aria-label="Order stage filter and search" className="space-y-4">
        <div
          role="tablist"
          aria-label="Filter orders by status"
          className="grid grid-cols-2 gap-2.5 sm:grid-cols-5"
        >
          {ORDER_FILTER_VALUES.map((status) => {
            const active = statusFilter === status;
            const label =
              status === "all"
                ? "All"
                : status.charAt(0).toUpperCase() + status.slice(1);
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => void setStatusFilter(status)}
                className={`relative flex min-h-16 flex-col justify-between overflow-hidden rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                  status === "all" ? "col-span-2 sm:col-span-1" : ""
                } ${
                  active
                    ? "border-[#141413] bg-[#faf9f7]"
                    : "border-[#e6e2dc] bg-white hover:border-[#cfc9c0] hover:bg-[#faf9f7]/60"
                }`}
              >
                <span
                  className={`text-xs font-medium ${
                    active ? "text-[#141413]" : "text-[#5c5955]"
                  }`}
                >
                  {label}
                </span>
                <span className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#141413]">
                  {statusCounts[status]}
                </span>
                {active ? (
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 bottom-0 h-0.5 ${FILTER_ACCENT_BAR[status]}`}
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex-1 md:max-w-md">
            <div className="flex items-center justify-between text-xs text-[#5c5955]">
              <span>Service pass progress</span>
              <span className="font-mono tabular-nums">
                {statusCounts.new} new · {statusCounts.preparing} prep · {statusCounts.ready} ready
              </span>
            </div>
            <div
              aria-hidden="true"
              className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-[#f0ede8]"
            >
              {statusCounts.new > 0 ? (
                <span style={{ width: `${newPct}%` }} className="bg-blue-600" />
              ) : null}
              {statusCounts.preparing > 0 ? (
                <span style={{ width: `${prepPct}%` }} className="bg-amber-600" />
              ) : null}
              {statusCounts.ready > 0 ? (
                <span style={{ width: `${readyPct}%` }} className="bg-green-700" />
              ) : null}
            </div>
          </div>

          <div className="w-full md:w-72">
            <label htmlFor="orders-search" className="sr-only">
              Search by table, ticket number, or dish
            </label>
            <input
              id="orders-search"
              type="search"
              value={searchQuery}
              onChange={(event) => void setSearchQuery(event.target.value || null)}
              placeholder="Search table, ticket #, or item..."
              className="min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3.5 py-2 text-sm text-[#141413] placeholder:text-[#5c5955]"
            />
          </div>
        </div>
      </section>

      {actionError ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {actionError}
        </div>
      ) : null}

      <OrderList
        orders={filteredOrders}
        isLoading={isLoading}
        error={error}
        selectedOrderId={selectedOrderId || null}
        updatingOrderId={updatingOrderId}
        hasActiveFilter={statusFilter !== "all" || searchQuery.trim().length > 0}
        onRetry={() => void refreshOrders()}
        onClearFilter={() => {
          void setStatusFilter("all");
          void setSearchQuery(null);
        }}
        onOpenCreateOrder={() => setIsCreateOpen(true)}
        onSelectOrder={(order) =>
          void setSelectedOrderId(selectedOrderId === order.id ? null : order.id)
        }
        onAdvanceStatus={handleAdvanceStatus}
        canAdvanceOrder={canAdvanceOrder}
      />

      {selectedOrder ? (
        <section
          aria-labelledby="selected-order-heading"
          className="rounded-lg border border-[#141413] bg-[#faf9f7] p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e6e2dc] pb-4">
            <div>
              <h2
                id="selected-order-heading"
                className="text-base font-semibold text-[#141413]"
              >
                Order #{selectedOrder.ticketNumber} · Table {selectedOrder.tableNumber}
              </h2>
              <p className="mt-0.5 text-sm text-[#5c5955]">
                Total:{" "}
                <span className="font-mono font-semibold text-[#141413]">
                  {formatPaise(selectedOrder.totalPaise)}
                </span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <OrderStatusBadge status={selectedOrder.status} size="md" />
              {selectedOrder.rawStatus !== "settled" &&
              selectedOrder.rawStatus !== "cancelled" &&
              (!auth?.user ||
                auth.user.role === "waiter" ||
                auth.user.role === "manager") ? (
                <Button
                  variant="accent"
                  disabled={isGeneratingBill}
                  onClick={() => void handleGenerateBill(selectedOrder)}
                >
                  {isGeneratingBill ? "Generating Bill..." : "Generate Bill"}
                </Button>
              ) : null}
              <Link
                href={`/billing?ticketId=${encodeURIComponent(selectedOrder.id)}`}
                className={getButtonClasses({ variant: "primary" })}
              >
                Open Billing
              </Link>
              <Button variant="secondary" onClick={() => void setSelectedOrderId(null)}>
                Close Details
              </Button>
            </div>
          </div>

          {selectedOrder.statusHistory.length > 0 ? (
            <div className="mt-4">
              <h3 className="text-xs font-semibold text-[#5c5955]">
                Status timeline
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-[#141413]">
                {selectedOrder.statusHistory.map((entry, idx) => (
                  <li
                    key={`${entry.status}-${entry.changedAt}-${idx}`}
                    className="flex items-center gap-2"
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full bg-[#141413]"
                      aria-hidden="true"
                    />
                    <span className="font-semibold capitalize">{entry.status}</span>
                    <span className="text-[#5c5955]">at</span>
                    <span className="font-mono text-xs tabular-nums">
                      {new Date(entry.changedAt).toLocaleTimeString("en-IN", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    {entry.changedBy ? (
                      <span className="text-[#5c5955]">by {entry.changedBy}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      <CreateOrderDrawer
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onOrderCreated={(ticket) => {
          setOrders((prev) => upsertTicket(prev, ticket, tableMap));
        }}
      />
    </div>
  );
}

export default function OrdersPage() {
  return (
    <StaffShell>
      <Suspense fallback={<LoadingState label="Loading restaurant orders..." cardCount={3} />}>
        <OrdersPageContent />
      </Suspense>
    </StaffShell>
  );
}
