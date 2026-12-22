"use client";

import { useEffect, useState } from "react";
import { OrderStatusControl } from "@/components/kitchen/OrderStatusControl";
import { OrderStatusBadge } from "@/components/shared/OrderStatusBadge";
import type { OrderStatus, OrderTicket } from "@/types/order";

function computeElapsedInfo(
  createdAt: string,
  nowMs: number
): {
  label: string;
  badgeClass: string;
  barClass: string;
  progressPct: number;
  urgencyLabel: string | null;
} {
  const createdMs = new Date(createdAt).getTime();
  if (Number.isNaN(createdMs)) {
    return {
      label: "0m 00s",
      badgeClass: "border-[#e6e2dc] bg-[#faf9f7] text-[#5c5955]",
      barClass: "bg-[#5c5955]",
      progressPct: 0,
      urgencyLabel: null,
    };
  }
  const diffSeconds = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
  const mins = Math.floor(diffSeconds / 60);
  const secs = diffSeconds % 60;

  const label =
    mins >= 60
      ? `${Math.floor(mins / 60)}h ${mins % 60}m`
      : `${mins}m ${String(secs).padStart(2, "0")}s`;

  // 15-minute target service window for visual wait progress.
  const progressPct = Math.min(100, Math.round((diffSeconds / 900) * 100));

  if (mins >= 12) {
    return {
      label,
      badgeClass: "border-red-300 bg-red-50 text-red-900",
      barClass: "bg-red-700",
      progressPct,
      urgencyLabel: "Priority",
    };
  }

  if (mins >= 5) {
    return {
      label,
      badgeClass: "border-amber-300 bg-amber-50 text-amber-900",
      barClass: "bg-amber-600",
      progressPct,
      urgencyLabel: "Waiting",
    };
  }

  return {
    label,
    badgeClass: "border-[#e6e2dc] bg-[#faf9f7] text-[#5c5955]",
    barClass: "bg-[#141413]",
    progressPct,
    urgencyLabel: null,
  };
}

export function KitchenOrderCard({
  order,
  isUpdating = false,
  onTransition,
}: {
  order: OrderTicket;
  isUpdating?: boolean;
  onTransition: (orderId: string, currentStatus: OrderStatus, nextStatus: OrderStatus) => void;
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 10000);
    return () => window.clearInterval(timer);
  }, []);

  const elapsed = computeElapsedInfo(order.createdAt, nowMs);

  return (
    <article
      aria-label={`Table ${order.tableNumber} order ${order.ticketNumber}`}
      className="flex flex-col justify-between overflow-hidden rounded-lg border border-[#e6e2dc] bg-white"
    >
      <div aria-hidden="true" className="h-1 w-full bg-[#f0ede8]">
        <div
          style={{ width: `${elapsed.progressPct}%` }}
          className={`h-full ${elapsed.barClass}`}
        />
      </div>

      <div className="p-4">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#f0ede8] pb-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="whitespace-nowrap text-xl font-bold tracking-tight text-[#141413]">
                Table {order.tableNumber}
              </h3>
              <span className="font-mono text-xs font-medium text-[#5c5955]">
                #{order.ticketNumber}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center whitespace-nowrap rounded border px-2 py-0.5 font-mono text-xs font-medium tabular-nums ${elapsed.badgeClass}`}
              >
                {elapsed.urgencyLabel ? `${elapsed.urgencyLabel} · ` : ""}
                {elapsed.label}
              </span>
            </div>
          </div>
          <OrderStatusBadge status={order.status} size="sm" />
        </div>

        <ul className="mt-2 divide-y divide-[#f0ede8]">
          {order.items.map((item) => (
            <li
              key={item.id || `${item.menuItemId}-${item.nameSnapshot}`}
              className="py-2.5 first:pt-1 last:pb-1"
            >
              <div className="flex items-start gap-2.5">
                <span className="inline-flex min-w-8 shrink-0 items-center justify-center rounded bg-[#141413] px-2 py-0.5 font-mono text-sm font-semibold tabular-nums text-white">
                  {item.quantity}x
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-base font-semibold leading-snug text-[#141413]">
                    {item.nameSnapshot}
                  </span>
                  {item.modifiers.length > 0 ? (
                    <p className="mt-0.5 text-xs font-medium text-[#5c5955]">
                      {item.modifiers.map((mod) => mod.name).join(" · ")}
                    </p>
                  ) : null}
                  {item.notes ? (
                    <p className="mt-1 text-xs font-semibold text-amber-900">
                      Prep note: {item.notes}
                    </p>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>

        {order.notes ? (
          <p className="mt-2.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
            Order note: {order.notes}
          </p>
        ) : null}
      </div>

      <div className="border-t border-[#f0ede8] bg-[#faf9f7] p-3">
        <OrderStatusControl
          orderId={order.id}
          currentStatus={order.status}
          isUpdating={isUpdating}
          onTransition={onTransition}
        />
      </div>
    </article>
  );
}
