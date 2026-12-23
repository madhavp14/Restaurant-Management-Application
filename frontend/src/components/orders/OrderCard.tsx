"use client";

import { OrderStatusBadge } from "@/components/shared/OrderStatusBadge";
import { Button } from "@/components/ui";
import { formatPaise } from "@/lib/money";
import { getNextOrderStatus, type OrderStatus, type OrderTicket } from "@/types/order";

function formatOrderTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Just now";
  }
  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const SERVER_TINTS = [
  "bg-emerald-50 text-emerald-900 border-emerald-200",
  "bg-sky-50 text-sky-900 border-sky-200",
  "bg-amber-50 text-amber-900 border-amber-200",
  "bg-rose-50 text-rose-900 border-rose-200",
];

function getServerTint(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % SERVER_TINTS.length;
  }
  return SERVER_TINTS[Math.abs(hash) % SERVER_TINTS.length];
}

const NEXT_ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  new: "Start Preparing",
  preparing: "Mark Ready",
  ready: "Mark Served",
};

export function OrderCard({
  order,
  isSelected = false,
  isUpdating = false,
  canAdvance = true,
  onSelect,
  onAdvanceStatus,
}: {
  order: OrderTicket;
  isSelected?: boolean;
  isUpdating?: boolean;
  canAdvance?: boolean;
  onSelect?: (order: OrderTicket) => void;
  onAdvanceStatus?: (order: OrderTicket, nextStatus: OrderStatus) => void;
}) {
  const nextStatus = getNextOrderStatus(order.status);
  const nextLabel = NEXT_ACTION_LABEL[order.status];

  return (
    <article
      className={`flex flex-col justify-between overflow-hidden rounded-lg border bg-white transition-colors ${
        isSelected
          ? "border-[#141413] ring-1 ring-[#141413]"
          : "border-[#e6e2dc] hover:border-[#cfc9c0]"
      }`}
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#f0ede8] bg-[#faf9f7] px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-semibold tracking-tight text-[#141413]">
                Table {order.tableNumber}
              </h3>
              <span className="font-mono text-xs font-medium text-[#5c5955]">
                #{order.ticketNumber}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#5c5955]">
              <span className="font-mono tabular-nums">
                {formatOrderTime(order.createdAt)}
              </span>
              {order.waiterName ? (
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-semibold ${getServerTint(order.waiterName)}`}
                  >
                    {order.waiterName.charAt(0).toUpperCase()}
                  </span>
                  <span className="font-medium text-[#141413]">
                    {order.waiterName}
                  </span>
                </span>
              ) : null}
            </div>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>

        <ul
          className="divide-y divide-[#f0ede8] px-4 py-2"
          aria-label={`Items for order ${order.ticketNumber}`}
        >
          {order.items.map((item) => (
            <li
              key={item.id || `${item.menuItemId}-${item.nameSnapshot}`}
              className="flex items-start justify-between gap-3 py-2.5 text-sm"
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="mt-0.5 inline-flex shrink-0 items-center rounded bg-[#f4f2ee] px-1.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#141413]">
                  {item.quantity}x
                </span>
                <div className="min-w-0">
                  <span className="block font-medium text-[#141413]">
                    {item.nameSnapshot}
                  </span>
                  {item.modifiers.length > 0 ? (
                    <span className="mt-0.5 block text-xs text-[#5c5955]">
                      {item.modifiers.map((mod) => mod.name).join(", ")}
                    </span>
                  ) : null}
                  {item.notes ? (
                    <span className="mt-0.5 block text-xs font-medium text-amber-900">
                      Note: {item.notes}
                    </span>
                  ) : null}
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-[#5c5955]">
                {formatPaise(item.priceSnapshotPaise * item.quantity)}
              </span>
            </li>
          ))}
        </ul>

        {order.notes ? (
          <div className="px-4 pb-3">
            <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
              Ticket note: {order.notes}
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ede8] bg-[#faf9f7] px-4 py-3">
        <div>
          <span className="block text-xs text-[#5c5955]">Order total</span>
          <span className="font-mono text-base font-semibold tabular-nums text-[#141413]">
            {formatPaise(order.totalPaise)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onSelect ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onSelect(order)}
            >
              {isSelected ? "Hide Details" : "Details"}
            </Button>
          ) : null}

          {canAdvance && onAdvanceStatus && nextStatus && nextLabel ? (
            <Button
              variant="primary"
              size="sm"
              disabled={isUpdating}
              onClick={() => onAdvanceStatus(order, nextStatus)}
            >
              {isUpdating ? "Updating..." : nextLabel}
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
