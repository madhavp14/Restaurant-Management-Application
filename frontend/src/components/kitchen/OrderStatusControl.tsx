"use client";

import { Button, type ButtonVariant } from "@/components/ui";
import {
  getNextOrderStatus,
  isValidStatusTransition,
  type OrderStatus,
} from "@/types/order";

const ACTION_CONFIG: Record<
  Exclude<OrderStatus, "served">,
  { label: string; variant: ButtonVariant }
> = {
  new: { label: "Start Preparing", variant: "primary" },
  preparing: { label: "Mark Ready", variant: "accent" },
  ready: { label: "Mark Served", variant: "success" },
};

export function OrderStatusControl({
  orderId,
  currentStatus,
  isUpdating = false,
  onTransition,
}: {
  orderId: string;
  currentStatus: OrderStatus;
  isUpdating?: boolean;
  onTransition: (orderId: string, currentStatus: OrderStatus, nextStatus: OrderStatus) => void;
}) {
  const nextStatus = getNextOrderStatus(currentStatus);

  if (!nextStatus || currentStatus === "served") {
    return (
      <span className="inline-flex min-h-12 w-full items-center justify-center rounded-md border border-[#e6e2dc] bg-[#faf9f7] px-3 py-2 text-sm font-semibold text-[#5c5955]">
        Completed
      </span>
    );
  }

  const config = ACTION_CONFIG[currentStatus];

  const handleClick = () => {
    if (!isValidStatusTransition(currentStatus, nextStatus)) {
      return;
    }
    onTransition(orderId, currentStatus, nextStatus);
  };

  return (
    <Button
      variant={config.variant}
      size="lg"
      disabled={isUpdating}
      onClick={handleClick}
      className="w-full"
    >
      {isUpdating ? "Updating..." : config.label}
    </Button>
  );
}
