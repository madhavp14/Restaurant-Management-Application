import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { KitchenBoard } from "@/components/kitchen/KitchenBoard";
import { OrderStatusControl } from "@/components/kitchen/OrderStatusControl";
import { isValidStatusTransition, type OrderTicket } from "@/types/order";

const SAMPLE_KITCHEN_ORDERS: OrderTicket[] = [
  {
    id: "k-1",
    ticketNumber: "K001",
    tableId: "t-2",
    tableNumber: "2",
    status: "new",
    items: [
      {
        id: "li-1",
        menuItemId: "m-1",
        nameSnapshot: "Masala Dosa",
        quantity: 2,
        priceSnapshotPaise: 15000,
        modifiers: [],
        status: "new",
      },
    ],
    totalPaise: 30000,
    statusHistory: [],
    createdAt: "2026-12-23T10:00:00.000Z",
    updatedAt: "2026-12-23T10:00:00.000Z",
  },
  {
    id: "k-2",
    ticketNumber: "K002",
    tableId: "t-4",
    tableNumber: "4",
    status: "preparing",
    items: [
      {
        id: "li-2",
        menuItemId: "m-2",
        nameSnapshot: "Butter Naan",
        quantity: 3,
        priceSnapshotPaise: 6000,
        modifiers: [],
        status: "preparing",
      },
    ],
    totalPaise: 18000,
    statusHistory: [],
    createdAt: "2026-12-23T10:02:00.000Z",
    updatedAt: "2026-12-23T10:03:00.000Z",
  },
  {
    id: "k-3",
    ticketNumber: "K003",
    tableId: "t-7",
    tableNumber: "7",
    status: "ready",
    items: [
      {
        id: "li-3",
        menuItemId: "m-3",
        nameSnapshot: "Veg Biryani",
        quantity: 1,
        priceSnapshotPaise: 24000,
        modifiers: [],
        status: "ready",
      },
    ],
    totalPaise: 24000,
    statusHistory: [],
    createdAt: "2026-12-23T10:05:00.000Z",
    updatedAt: "2026-12-23T10:12:00.000Z",
  },
];

describe("KitchenBoard", () => {
  it("renders orders grouped into New, Preparing, and Ready columns", () => {
    render(
      <KitchenBoard
        orders={SAMPLE_KITCHEN_ORDERS}
        isLoading={false}
        error={null}
        onTransition={vi.fn()}
      />
    );

    expect(screen.getByRole("heading", { name: "New" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Preparing" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ready" })).toBeInTheDocument();
    expect(screen.getByText("Table 2")).toBeInTheDocument();
    expect(screen.getByText("Masala Dosa")).toBeInTheDocument();
    expect(screen.getByText("Butter Naan")).toBeInTheDocument();
    expect(screen.getByText("Veg Biryani")).toBeInTheDocument();
  });

  it("triggers valid forward status transitions", async () => {
    const user = userEvent.setup();
    const onTransition = vi.fn();

    render(
      <KitchenBoard
        orders={SAMPLE_KITCHEN_ORDERS}
        isLoading={false}
        error={null}
        onTransition={onTransition}
      />
    );

    await user.click(screen.getByRole("button", { name: "Start Preparing" }));
    expect(onTransition).toHaveBeenCalledWith("k-1", "new", "preparing");

    await user.click(screen.getByRole("button", { name: "Mark Ready" }));
    expect(onTransition).toHaveBeenCalledWith("k-2", "preparing", "ready");

    await user.click(screen.getByRole("button", { name: "Mark Served" }));
    expect(onTransition).toHaveBeenCalledWith("k-3", "ready", "served");
  });

  it("prevents invalid status transitions", () => {
    expect(isValidStatusTransition("new", "ready")).toBe(false);
    expect(isValidStatusTransition("new", "served")).toBe(false);
    expect(isValidStatusTransition("preparing", "new")).toBe(false);
    expect(isValidStatusTransition("ready", "preparing")).toBe(false);
    expect(isValidStatusTransition("served", "new")).toBe(false);

    render(
      <OrderStatusControl
        orderId="k-done"
        currentStatus="served"
        onTransition={vi.fn()}
      />
    );
    expect(screen.getByText("Completed")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
