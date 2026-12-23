"use client";

import { OrderCard } from "@/components/orders/OrderCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/ServiceStates";
import type { OrderStatus, OrderTicket } from "@/types/order";

export function OrderList({
  orders,
  isLoading,
  error,
  selectedOrderId,
  updatingOrderId,
  hasActiveFilter = false,
  onRetry,
  onClearFilter,
  onOpenCreateOrder,
  onSelectOrder,
  onAdvanceStatus,
  canAdvanceOrder,
}: {
  orders: OrderTicket[];
  isLoading: boolean;
  error: string | null;
  selectedOrderId?: string | null;
  updatingOrderId?: string | null;
  hasActiveFilter?: boolean;
  onRetry?: () => void;
  onClearFilter?: () => void;
  onOpenCreateOrder?: () => void;
  onSelectOrder?: (order: OrderTicket) => void;
  onAdvanceStatus?: (order: OrderTicket, nextStatus: OrderStatus) => void;
  canAdvanceOrder?: (order: OrderTicket, nextStatus: OrderStatus) => boolean;
}) {
  if (isLoading) {
    return <LoadingState label="Loading restaurant orders..." cardCount={3} />;
  }

  if (error) {
    return (
      <ErrorState
        title="Could not load orders"
        message={error}
        onRetry={onRetry}
      />
    );
  }

  if (orders.length === 0) {
    if (hasActiveFilter && onClearFilter) {
      return (
        <EmptyState
          title="No matching orders"
          description="No orders match the current status or search filter."
          actionLabel="Show all orders"
          onAction={onClearFilter}
        />
      );
    }

    return (
      <EmptyState
        title="No orders yet"
        description="Orders placed for seated tables will appear here in real time."
        actionLabel={onOpenCreateOrder ? "Create new order" : undefined}
        onAction={onOpenCreateOrder}
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {orders.map((order) => {
        const nextStatus = order.status === "new" ? "preparing" : order.status === "preparing" ? "ready" : order.status === "ready" ? "served" : null;
        const canAdvance = nextStatus && canAdvanceOrder ? canAdvanceOrder(order, nextStatus) : true;
        return (
          <OrderCard
            key={order.id}
            order={order}
            isSelected={selectedOrderId === order.id}
            isUpdating={updatingOrderId === order.id}
            canAdvance={canAdvance}
            onSelect={onSelectOrder}
            onAdvanceStatus={onAdvanceStatus}
          />
        );
      })}
    </div>
  );
}
