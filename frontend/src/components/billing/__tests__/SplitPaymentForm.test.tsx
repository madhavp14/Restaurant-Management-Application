import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import { describe, expect, it, vi } from "vitest";
import { PaymentForm } from "@/components/billing/PaymentForm";
import { SplitPaymentForm } from "@/components/billing/SplitPaymentForm";
import { splitPaiseEqually, sumPaise } from "@/lib/money";
import type { Bill } from "@/types/billing";

const SAMPLE_BILL: Bill = {
  id: "bill-1",
  billNumber: "B100",
  ticketId: "t-1",
  tableId: "tbl-3",
  tableNumber: "3",
  items: [
    {
      id: "bi-1",
      nameSnapshot: "Dal Makhani",
      quantity: 1,
      unitPricePaise: 6000,
      lineTotalPaise: 6000,
    },
    {
      id: "bi-2",
      nameSnapshot: "Garlic Naan",
      quantity: 2,
      unitPricePaise: 2000,
      lineTotalPaise: 4000,
    },
  ],
  subtotalPaise: 10000,
  taxPaise: 0,
  serviceChargePaise: 0,
  totalPaise: 10000,
  paidPaise: 0,
  remainingPaise: 10000,
  status: "unpaid",
  splits: [],
  payments: [],
  createdAt: "2026-12-23T10:00:00.000Z",
  updatedAt: "2026-12-23T10:00:00.000Z",
};

describe("SplitPaymentForm & paise reconciliation", () => {
  it("splits ₹100.00 equally into 3 integer-paise shares without losing 1 paisa", async () => {
    expect(splitPaiseEqually(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(sumPaise(splitPaiseEqually(10000, 3))).toBe(10000);

    const user = userEvent.setup();
    const onApplySplit = vi.fn().mockResolvedValue(undefined);

    render(<SplitPaymentForm bill={SAMPLE_BILL} onApplySplit={onApplySplit} />, {
      wrapper: withNuqsTestingAdapter({ hasMemory: true }),
    });

    const guestInput = screen.getByLabelText("Number of Guests");
    await user.clear(guestInput);
    await user.type(guestInput, "3");

    expect(screen.getByText("₹33.34")).toBeInTheDocument();
    expect(screen.getAllByText("₹33.33")).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Apply Split Allocation" }));
    expect(onApplySplit).toHaveBeenCalledWith({
      mode: "equal",
      splits: [
        { label: "Guest 1", amountPaise: 3334 },
        { label: "Guest 2", amountPaise: 3333 },
        { label: "Guest 3", amountPaise: 3333 },
      ],
    });
  });

  it("allocates payments by item and reconciles to exact bill total", async () => {
    const user = userEvent.setup();
    const onApplySplit = vi.fn().mockResolvedValue(undefined);

    render(<SplitPaymentForm bill={SAMPLE_BILL} onApplySplit={onApplySplit} />, {
      wrapper: withNuqsTestingAdapter({ hasMemory: true }),
    });

    await user.click(screen.getByRole("tab", { name: "Split by Item" }));
    await user.click(screen.getByRole("button", { name: "Apply Split Allocation" }));

    expect(onApplySplit).toHaveBeenCalledWith({
      mode: "by_item",
      splits: [
        { label: "Guest 1", amountPaise: 6000, itemIds: ["bi-1"] },
        { label: "Guest 2", amountPaise: 4000, itemIds: ["bi-2"] },
      ],
    });
  });

  it("rejects invalid split when an item is unassigned", async () => {
    const user = userEvent.setup();
    const onApplySplit = vi.fn();

    render(<SplitPaymentForm bill={SAMPLE_BILL} onApplySplit={onApplySplit} />, {
      wrapper: withNuqsTestingAdapter({ hasMemory: true }),
    });

    await user.click(screen.getByRole("tab", { name: "Split by Item" }));
    await user.selectOptions(
      screen.getByLabelText("Assign Dal Makhani to guest"),
      ""
    );
    await user.click(screen.getByRole("button", { name: "Apply Split Allocation" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Assign all 1 remaining item(s)"
    );
    expect(onApplySplit).not.toHaveBeenCalled();
  });

  it("blocks payments exceeding remaining balance in PaymentForm", async () => {
    const user = userEvent.setup();
    const onSubmitPayment = vi.fn();

    render(<PaymentForm bill={SAMPLE_BILL} onSubmitPayment={onSubmitPayment} />);

    const amountInput = screen.getByLabelText("Amount (₹)");
    await user.clear(amountInput);
    await user.type(amountInput, "150.00");
    await user.click(screen.getByRole("button", { name: "Record Sandbox Payment" }));

    expect(screen.getByRole("alert")).toHaveTextContent("exceeds remaining balance");
    expect(onSubmitPayment).not.toHaveBeenCalled();
  });
});
