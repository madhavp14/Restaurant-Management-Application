import { expect, test } from "@playwright/test";

test.describe("Order Management (/orders)", () => {
  test("displays orders, filters by status, and creates a new order while disabling unavailable items", async ({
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

    const orders = [
      {
        id: "ord-101",
        ticketNumber: "T101",
        tableId: "tbl-5",
        tableNumber: "5",
        waiterName: "Aarav",
        status: "new",
        items: [
          {
            id: "line-1",
            menuItemId: "menu-1",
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
      {
        id: "ord-102",
        ticketNumber: "T102",
        tableId: "6b2c94d91fc100c1b0704140",
        waiterName: "Meera",
        status: "ready",
        items: [
          {
            id: "line-2",
            menuItemId: "menu-2",
            nameSnapshot: "Masala Dosa",
            quantity: 1,
            priceSnapshotPaise: 15000,
            modifiers: [],
            status: "ready",
          },
        ],
        totalPaise: 15000,
        statusHistory: [
          { status: "new", changedAt: "2026-12-23T09:45:00.000Z" },
          { status: "ready", changedAt: "2026-12-23T09:55:00.000Z" },
        ],
        createdAt: "2026-12-23T09:45:00.000Z",
        updatedAt: "2026-12-23T09:55:00.000Z",
      },
    ];

    await page.route("**/api/tickets", async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: orders }),
        });
        return;
      }

      if (route.request().method() === "POST") {
        const body = route.request().postDataJSON() as {
          tableId: string;
          lines: Array<{ menuItemId: string; quantity: number }>;
        };
        const created = {
          id: "ord-103",
          ticketNumber: "T103",
          tableId: body.tableId,
          tableNumber: "3",
          waiterName: "Aarav",
          status: "open",
          lines: [
            {
              _id: "line-3",
              menuItemId: "menu-1",
              nameSnapshot: "Paneer Tikka",
              quantity: body.lines[0]?.quantity ?? 1,
              priceSnapshot: 25000,
              modifiers: [],
              lineStatus: "new",
            },
          ],
          statusHistory: [{ status: "open", at: "2026-12-23T10:05:00.000Z" }],
          createdAt: "2026-12-23T10:05:00.000Z",
          updatedAt: "2026-12-23T10:05:00.000Z",
        };
        orders.unshift(created as unknown as (typeof orders)[number]);
        await route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ success: true, data: { ticket: created } }),
        });
      }
    });

    await page.route("**/api/tables", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: [
            { id: "6b2c94d91fc100c1b0704140", number: "2", status: "occupied" },
            { id: "tbl-3", number: "3", status: "occupied" },
          ],
        }),
      });
    });

    await page.route("**/api/menu", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: "menu-1",
              name: "Paneer Tikka",
              category: "Starters",
              pricePaise: 25000,
              isAvailable: true,
            },
            {
              id: "menu-soldout",
              name: "Truffle Mushroom Soup",
              category: "Soups",
              pricePaise: 18000,
              isAvailable: false,
            },
          ],
        }),
      });
    });

    await page.goto("/orders");

    await expect(page.getByRole("heading", { name: "Order Management" })).toBeVisible();
    await expect(page.getByText("Table 5")).toBeVisible();
    await expect(page.getByText("Paneer Tikka")).toBeVisible();

    await page.getByRole("tab", { name: /Ready/i }).click();
    await expect(page).toHaveURL(/status=ready/);
    await expect(page.getByText("Table 2")).toBeVisible();
    await expect(page.getByText("Table 4140")).not.toBeVisible();
    await expect(page.getByText("Masala Dosa")).toBeVisible();
    await expect(page.getByText("Paneer Tikka")).not.toBeVisible();

    await page.getByRole("link", { name: "Menu" }).click();
    await expect(page).toHaveURL(/\/menu$/);

    await page.getByRole("link", { name: "Orders" }).click();
    await expect(page).toHaveURL(/\/orders$/);
    await expect(
      page.getByRole("list", { name: "Items for order T101" }).getByText("Paneer Tikka")
    ).toBeVisible();

    await page.getByRole("tab", { name: /All/i }).click();
    await page.getByRole("button", { name: "New Order" }).click();

    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("button", { name: /Truffle Mushroom Soup/i })).toBeDisabled();

    await page.getByRole("button", { name: /Paneer Tikka/i }).click();
    await page.getByRole("button", { name: "Place Order" }).click();

    await expect(page.getByText("#T103")).toBeVisible();
  });
});
