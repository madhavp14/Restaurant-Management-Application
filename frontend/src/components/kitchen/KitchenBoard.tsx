"use client";

import { KitchenOrderCard } from "@/components/kitchen/KitchenOrderCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/ServiceStates";
import type { OrderStatus, OrderTicket } from "@/types/order";

const BOARD_COLUMNS: Array<{
  status: Exclude<OrderStatus, "served">;
  title: string;
  subtitle: string;
  dotClass: string;
  emptyText: string;
}> = [
  {
    status: "new",
    title: "New",
    subtitle: "Waiting to fire",
    dotClass: "bg-blue-600",
    emptyText: "No new tickets waiting to start.",
  },
  {
    status: "preparing",
    title: "Preparing",
    subtitle: "On the line",
    dotClass: "bg-amber-600",
    emptyText: "No tickets currently cooking.",
  },
  {
    status: "ready",
    title: "Ready",
    subtitle: "Pass pickup",
    dotClass: "bg-green-700",
    emptyText: "No ready tickets waiting for pickup.",
  },
];

export function KitchenBoard({
  orders,
  isLoading,
  error,
  updatingOrderId,
  transitionError,
  onRetry,
  onTransition,
}: {
  orders: OrderTicket[];
  isLoading: boolean;
  error: string | null;
  updatingOrderId?: string | null;
  transitionError?: string | null;
  onRetry?: () => void;
  onTransition: (orderId: string, currentStatus: OrderStatus, nextStatus: OrderStatus) => void;
}) {
  if (isLoading) {
    return <LoadingState label="Loading kitchen queue..." cardCount={3} />;
  }

  if (error) {
    return (
      <ErrorState
        title="Unable to load kitchen queue"
        message={error}
        onRetry={onRetry}
      />
    );
  }

  const activeOrders = orders.filter((order) => order.status !== "served");

  if (activeOrders.length === 0) {
    return (
      <EmptyState
        title="Kitchen queue is clear"
        description="Active incoming orders will appear automatically across New, Preparing, and Ready lanes."
      />
    );
  }

  return (
    <div className="space-y-4">
      {transitionError ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {transitionError}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {BOARD_COLUMNS.map((column) => {
          const columnOrders = activeOrders.filter(
            (order) => order.status === column.status
          );

          return (
            <section
              key={column.status}
              aria-labelledby={`kitchen-col-${column.status}`}
              className="flex flex-col rounded-xl bg-[#f4f2ee] p-3"
            >
              <header className="mb-3 flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`h-2.5 w-2.5 shrink-0 rounded-full ${column.dotClass}`}
                  />
                  <div>
                    <h2
                      id={`kitchen-col-${column.status}`}
                      className="text-sm font-semibold text-[#141413]"
                    >
                      {column.title}
                    </h2>
                    <p className="text-xs text-[#5c5955]">{column.subtitle}</p>
                  </div>
                </div>
                <span className="inline-flex min-w-7 items-center justify-center rounded-md border border-[#e6e2dc] bg-white px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#141413]">
                  {columnOrders.length}
                </span>
              </header>

              <div className="flex-1">
                {columnOrders.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#cfc9c0] bg-white/80 p-5 text-center text-sm text-[#5c5955]">
                    {column.emptyText}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {columnOrders.map((order) => (
                      <KitchenOrderCard
                        key={order.id}
                        order={order}
                        isUpdating={updatingOrderId === order.id}
                        onTransition={onTransition}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
