import { expect, test } from "@playwright/test";

test.describe("Billing & Split Payment (/billing)", () => {
  test("supports equal split, by-item split, overpayment validation, and sandbox payment", async ({
    page,
  }) => {
    await page.route("**/api/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: { user: { id: "w-1", name: "Aarav", email: "waiter@demo.test", role: "waiter" } },
        }),
      });
    });

    let currentBill = {
      id: "bill-501",
      billNumber: "B501",
      ticketId: "ord-101",
      tableId: "tbl-5",
      tableNumber: "5",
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
      splits: [] as Array<{
        id: string;
        label: string;
        amountPaise: number;
        paid: boolean;
      }>,
      payments: [] as Array<{
        id: string;
        billId: string;
        amountPaise: number;
        method: string;
        status: string;
        createdAt: string;
      }>,
      createdAt: "2026-12-23T10:15:00.000Z",
      updatedAt: "2026-12-23T10:15:00.000Z",
    };

    await page.route("**/api/bills", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { bills: [currentBill] } }),
      });
    });

    await page.route("**/api/payments*", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { payments: currentBill.payments } }),
      });
    });

    await page.route("**/api/bills/*/split", async (route) => {
      const body = route.request().postDataJSON() as
        | { mode: "equal"; count: number }
        | { mode: "by_item"; splits: Array<{ label: string; amount: number }> };
      let nextSplits: Array<{ id: string; label: string; amountPaise: number; paid: boolean }>;
      if (body.mode === "equal") {
        const base = Math.floor(currentBill.totalPaise / body.count);
        const rem = currentBill.totalPaise % body.count;
        nextSplits = Array.from({ length: body.count }, (_, idx) => ({
          id: `sp-${idx + 1}`,
          label: `Split ${idx + 1}`,
          amountPaise: idx < rem ? base + 1 : base,
          paid: false,
        }));
      } else {
        nextSplits = body.splits.map((split, idx) => ({
          id: `sp-${idx + 1}`,
          label: split.label,
          amountPaise: split.amount,
          paid: false,
        }));
      }
      currentBill = {
        ...currentBill,
        splits: nextSplits,
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { bill: currentBill } }),
      });
    });

    await page.route("**/api/bills/*/payments", async (route) => {
      const body = route.request().postDataJSON() as {
        splitIndex: number;
        amount: number;
        method: string;
      };
      const nextPaid = currentBill.paidPaise + body.amount;
      const nextRemaining = Math.max(0, currentBill.totalPaise - nextPaid);
      currentBill = {
        ...currentBill,
        paidPaise: nextPaid,
        remainingPaise: nextRemaining,
        status: nextRemaining === 0 ? "paid" : "partial",
        splits: currentBill.splits.map((split, idx) =>
          idx === body.splitIndex ? { ...split, paid: true } : split
        ),
        payments: [
          ...currentBill.payments,
          {
            id: `pay-${currentBill.payments.length + 1}`,
            billId: currentBill.id,
            amountPaise: body.amount,
            method: body.method,
            status: "completed",
            createdAt: "2026-12-23T10:20:00.000Z",
          },
        ],
      };
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            bill: currentBill,
            payment: currentBill.payments[currentBill.payments.length - 1],
          },
        }),
      });
    });

    await page.goto("/billing");

    await expect(
      page.getByRole("heading", { name: "Billing & Split Checkout" })
    ).toBeVisible();
    await expect(page.getByText("Bill #B501")).toBeVisible();

    const guestsInput = page.getByLabel("Number of Guests");
    await guestsInput.fill("3");
    await expect(page.getByText("₹33.34")).toBeVisible();
    await page.getByRole("button", { name: "Apply Split Allocation" }).click();
    await expect(page.getByText("Active Split Shares")).toBeVisible();

    await page.getByRole("tab", { name: "Split by Item" }).click();
    await page.getByRole("button", { name: "Apply Split Allocation" }).click();
    await expect(page.getByText("₹60.00").first()).toBeVisible();

    const amountInput = page.getByLabel("Amount (₹)");
    await amountInput.fill("200.00");
    await page.getByRole("button", { name: "Record Sandbox Payment" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "exceeds remaining balance" })
    ).toBeVisible();

    await page.getByLabel("Pay Split Share (optional)").selectOption("sp-1");
    await page.getByRole("button", { name: "Record Sandbox Payment" }).click();
    await expect(page.getByText(/Sandbox UPI payment/i)).toBeVisible();
    await expect(page.getByText("Partially Paid").first()).toBeVisible();
  });
});
