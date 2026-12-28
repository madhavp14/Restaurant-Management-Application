import { expect, test } from "@playwright/test";

test.describe("Kitchen Display System (/kitchen)", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("renders tablet Kanban columns and advances ticket status step-by-step", async ({
    page,
  }) => {
    await page.route("**/api/auth/me", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: { user: { id: "k-user-1", name: "Chef", email: "kitchen@demo.test", role: "kitchen" } },
        }),
      });
    });

    const queue = [
      {
        _id: "k-1",
        ticketNumber: "K201",
        tableId: { _id: "tbl-4", number: 4, status: "occupied" },
        status: "open",
        lines: [
          {
            _id: "li-1",
            menuItemId: "m-1",
            nameSnapshot: "Butter Chicken",
            quantity: 2,
            priceSnapshot: 32000,
            modifiers: [{ groupName: "Spice Level", optionLabel: "Mild", extraPrice: 0 }],
            lineStatus: "new",
          },
        ],
        statusHistory: [],
        createdAt: "2026-12-23T10:00:00.000Z",
        updatedAt: "2026-12-23T10:00:00.000Z",
      },
    ];

    await page.route("**/api/kitchen/queue", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { tickets: queue } }),
      });
    });

    await page.route("**/api/tickets/k-1", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { ticket: queue[0] } }),
      });
    });

    await page.route("**/api/kitchen/tickets/*/lines/*/status", async (route) => {
      const body = route.request().postDataJSON() as { status: string };
      queue[0] = {
        ...queue[0],
        status: body.status === "preparing" ? "in_progress" : body.status,
        lines: queue[0].lines.map((line) => ({ ...line, lineStatus: body.status })),
        updatedAt: "2026-12-23T10:04:00.000Z",
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: { ticket: queue[0] } }),
      });
    });

    await page.goto("/kitchen");

    await expect(
      page.getByRole("heading", { name: "Kitchen Display System" })
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "New" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Preparing" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ready" })).toBeVisible();
    await expect(page.getByText("Butter Chicken")).toBeVisible();

    await page.getByRole("button", { name: "Start Preparing" }).click();
    await expect(page.getByRole("button", { name: "Mark Ready" })).toBeVisible();

    await page.getByRole("button", { name: "Mark Ready" }).click();
    await expect(page.getByRole("button", { name: "Mark Served" })).toBeVisible();
  });
});
