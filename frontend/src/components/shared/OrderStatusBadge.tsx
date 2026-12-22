import type { BillStatus } from "@/types/billing";
import type { OrderStatus } from "@/types/order";

const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; classes: string; symbol: "dot" | "clock" | "check" | "done" }
> = {
  new: {
    label: "New",
    classes: "border-blue-200 bg-blue-50 text-blue-700",
    symbol: "dot",
  },
  preparing: {
    label: "Preparing",
    classes: "border-amber-300 bg-amber-50 text-amber-900",
    symbol: "clock",
  },
  ready: {
    label: "Ready",
    classes: "border-green-300 bg-green-50 text-green-800",
    symbol: "check",
  },
  served: {
    label: "Served",
    classes: "border-[#d6d3cd] bg-[#f4f2ee] text-[#44403c]",
    symbol: "done",
  },
};

function StatusGlyph({ symbol }: { symbol: "dot" | "clock" | "check" | "done" }) {
  if (symbol === "dot") {
    return (
      <svg className="h-2.5 w-2.5 shrink-0" viewBox="0 0 12 12" aria-hidden="true">
        <circle cx="6" cy="6" r="4" fill="currentColor" />
      </svg>
    );
  }
  if (symbol === "clock") {
    return (
      <svg
        className="h-3 w-3 shrink-0"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        aria-hidden="true"
      >
        <circle cx="8" cy="8" r="6" />
        <path d="M8 4.8V8l2.2 1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (symbol === "check") {
    return (
      <svg
        className="h-3 w-3 shrink-0"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        aria-hidden="true"
      >
        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg
      className="h-3 w-3 shrink-0"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      aria-hidden="true"
    >
      <path d="M2 8.5 4.8 11.2 10.5 5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M7.5 11.2 14 4.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function OrderStatusBadge({
  status,
  size = "sm",
}: {
  status: OrderStatus;
  size?: "sm" | "md";
}) {
  const config = ORDER_STATUS_CONFIG[status];
  const sizeClass =
    size === "md"
      ? "px-2.5 py-1 text-xs font-semibold sm:text-sm"
      : "px-2 py-0.5 text-xs font-semibold";

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border ${config.classes} ${sizeClass}`}
    >
      <StatusGlyph symbol={config.symbol} />
      <span>{config.label}</span>
    </span>
  );
}

const BILL_STATUS_CONFIG: Record<
  BillStatus,
  { label: string; classes: string; symbol: "dot" | "clock" | "check" }
> = {
  unpaid: {
    label: "Unpaid",
    classes: "border-amber-300 bg-amber-50 text-amber-900",
    symbol: "dot",
  },
  partial: {
    label: "Partially Paid",
    classes: "border-blue-200 bg-blue-50 text-blue-700",
    symbol: "clock",
  },
  paid: {
    label: "Paid",
    classes: "border-green-300 bg-green-50 text-green-800",
    symbol: "check",
  },
};

export function BillStatusBadge({
  status,
  size = "sm",
}: {
  status: BillStatus;
  size?: "sm" | "md";
}) {
  const config = BILL_STATUS_CONFIG[status];
  const sizeClass =
    size === "md"
      ? "px-2.5 py-1 text-xs font-semibold sm:text-sm"
      : "px-2 py-0.5 text-xs font-semibold";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border ${config.classes} ${sizeClass}`}
    >
      <StatusGlyph symbol={config.symbol} />
      <span>{config.label}</span>
    </span>
  );
}
