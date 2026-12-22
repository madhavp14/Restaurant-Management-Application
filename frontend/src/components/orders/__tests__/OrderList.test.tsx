import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { OrderList } from "@/components/orders/OrderList";
import type { OrderTicket } from "@/types/order";

const SAMPLE_ORDERS: OrderTicket[] = [
  {
    id: "ord-1",
    ticketNumber: "T101",
    tableId: "tbl-5",
    tableNumber: "5",
    waiterName: "Aarav",
    status: "new",
    items: [
      {
        id: "item-1",
        menuItemId: "m-1",
        nameSnapshot: "Paneer Tikka",
        quantity: 2,
        priceSnapshotPaise: 25000,
        modifiers: [{ name: "Extra Mint Chutney", pricePaise: 2000 }],
        status: "new",
      },
    ],
    totalPaise: 54000,
    statusHistory: [{ status: "new", changedAt: "2026-12-23T10:00:00.000Z" }],
    createdAt: "2026-12-23T10:00:00.000Z",
    updatedAt: "2026-12-23T10:00:00.000Z",
  },
];

describe("OrderList", () => {
  it("renders loading state", () => {
    render(
      <OrderList orders={[]} isLoading={true} error={null} />
    );
    expect(screen.getByRole("status")).toHaveTextContent("Loading restaurant orders...");
  });

  it("renders error state and triggers retry", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <OrderList
        orders={[]}
        isLoading={false}
        error="Backend connection timed out"
        onRetry={onRetry}
      />
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Backend connection timed out");
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("renders empty state with create order action", async () => {
    const user = userEvent.setup();
    const onOpenCreateOrder = vi.fn();

    render(
      <OrderList
        orders={[]}
        isLoading={false}
        error={null}
        onOpenCreateOrder={onOpenCreateOrder}
      />
    );

    expect(screen.getByText("No orders yet")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create new order" }));
    expect(onOpenCreateOrder).toHaveBeenCalledTimes(1);
  });

  it("renders order details, items, quantities, status, and total", () => {
    render(
      <OrderList orders={SAMPLE_ORDERS} isLoading={false} error={null} />
    );

    expect(screen.getByText("Table 5")).toBeInTheDocument();
    expect(screen.getByText("#T101")).toBeInTheDocument();
    expect(screen.getByText("Paneer Tikka")).toBeInTheDocument();
    expect(screen.getByText(/Extra Mint Chutney/)).toBeInTheDocument();
    expect(screen.getByText("New")).toBeInTheDocument();
    expect(screen.getByText("₹540.00")).toBeInTheDocument();
  });
});
