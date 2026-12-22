import { expect, test } from "@playwright/test";

test.describe("Management Modules (Dashboard, Menu, Tables, Reservations, Inventory, Reports)", () => {
  test("navigates across login, dashboard, menu, tables, reservations, inventory, and reports", async ({
    page,
  }) => {
    const user = { id: "u-1", name: "Kavya", email: "manager@demo.test", role: "manager" };
    const tables = [
      { id: "tbl-1", number: "1", capacity: 4, status: "free", section: "Main Hall" },
      { id: "tbl-2", number: "2", capacity: 6, status: "occupied", section: "Patio" },
    ];
    const menuItems = [
      {
        id: "m-1",
        name: "Paneer Tikka",
        category: "Starters",
        pricePaise: 25000,
        isAvailable: true,
        allergens: ["dairy"],
        modifierGroups: [],
      },
    ];
    const reservations = [
      {
        id: "res-1",
        guestName: "Ananya Verma",
        partySize: 4,
        reservationTime: "2026-12-23T19:00:00.000Z",
        tableId: "tbl-1",
        tableNumber: "1",
        status: "confirmed",
      },
    ];
    const ingredients = [
      { id: "ing-1", name: "Fresh Paneer", unit: "kg", quantity: 2, lowStockThreshold: 5 },
    ];

    await page.route("**/api/auth/me", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: user }) })
    );
    await page.route("**/api/auth/login", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: { user } }) })
    );
    await page.route("**/api/tickets", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: [] }) })
    );
    await page.route("**/api/tables", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: tables }) })
    );
    await page.route("**/api/tables/*/status", async (r) => {
      const body = r.request().postDataJSON() as { status: string };
      tables[0] = { ...tables[0], status: body.status };
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: tables[0] }) });
    });
    await page.route("**/api/menu", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: menuItems }) })
    );
    await page.route("**/api/menu/*/availability", async (r) => {
      const body = r.request().postDataJSON() as { isAvailable: boolean };
      menuItems[0] = { ...menuItems[0], isAvailable: body.isAvailable };
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: menuItems[0] }) });
    });
    await page.route("**/api/reservations*", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: reservations }) })
    );
    await page.route("**/api/reservations/*/seat", async (r) => {
      reservations[0] = { ...reservations[0], status: "seated" };
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: reservations[0] }) });
    });
    await page.route("**/api/ingredients", (r) =>
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: ingredients }) })
    );
    await page.route("**/api/ingredients/*/stock", async (r) => {
      const body = r.request().postDataJSON() as { quantity: number };
      ingredients[0] = { ...ingredients[0], quantity: body.quantity };
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, data: ingredients[0] }) });
    });
    await page.route("**/api/reports/sales*", (r) =>
      r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            totalRevenuePaise: 125000,
            totalOrders: 4,
            averageTicketPaise: 31250,
            daily: [{ date: "2026-12-23", orderCount: 4, revenuePaise: 125000 }],
          },
        }),
      })
    );
    await page.route("**/api/reports/top-items*", (r) =>
      r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: [{ menuItemId: "m-1", name: "Paneer Tikka", quantitySold: 6, revenuePaise: 150000 }],
        }),
      })
    );
    await page.route("**/api/reports/kitchen-times*", (r) =>
      r.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { averagePrepMins: 11.4, completedTickets: 4 } }),
      })
    );

    await page.goto("/login");
    await page.getByLabel("Staff Email").fill("manager@demo.test");
    await page.getByLabel("Password").fill("pass1234");
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByRole("heading", { name: "Floor & Kitchen Overview" })).toBeVisible();
    await expect(page.getByText("Ananya Verma")).toBeVisible();

    await page.goto("/menu");
    await expect(page.getByRole("heading", { name: "Menu & Modifiers" })).toBeVisible();
    await page.getByRole("button", { name: "Mark Sold Out" }).click();
    await expect(page.getByText("Sold out", { exact: true })).toBeVisible();

    await page.goto("/tables");
    await expect(page.getByRole("heading", { name: "Dining Tables" })).toBeVisible();
    await page.getByLabel("Update Status").first().selectOption("occupied");

    await page.goto("/reservations");
    await expect(page.getByRole("heading", { name: "Reservations" })).toBeVisible();
    await page.getByRole("button", { name: "Seat Guest" }).click();
    await expect(
      page.getByRole("article").getByText("Seated", { exact: true })
    ).toBeVisible();

    await page.goto("/inventory");
    await expect(page.getByRole("heading", { name: "Ingredient Inventory" })).toBeVisible();
    await page.getByRole("button", { name: "Adjust Stock" }).click();
    await page.getByLabel(/New Quantity/i).fill("12");
    await page.getByRole("button", { name: "Save Quantity" }).click();
    await expect(page.getByText("In stock", { exact: true })).toBeVisible();

    await page.goto("/reports");
    await expect(page.getByRole("heading", { name: "Sales & Service Reports" })).toBeVisible();
    await expect(page.getByText("₹1,250.00").first()).toBeVisible();
    await expect(page.getByText("Paneer Tikka")).toBeVisible();
  });
});
