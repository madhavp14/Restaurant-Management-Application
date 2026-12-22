import { expect, test } from "@playwright/test";

test.describe("Kitchen Display System (/kitchen)", () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test("renders tablet Kanban columns and advances ticket status step-by-step", async ({
    page,
  }) => {
    const queue = [
      {
        id: "k-1",
        ticketNumber: "K201",
        tableId: "tbl-4",
        tableNumber: "4",
        status: "new",
        items: [
          {
            id: "li-1",
            menuItemId: "m-1",
            nameSnapshot: "Butter Chicken",
            quantity: 2,
            priceSnapshotPaise: 32000,
            modifiers: [{ name: "Mild Spice", pricePaise: 0 }],
            status: "new",
          },
        ],
        totalPaise: 64000,
        statusHistory: [],
        createdAt: "2026-12-23T10:00:00.000Z",
        updatedAt: "2026-12-23T10:00:00.000Z",
      },
    ];

    await page.route("**/api/kitchen", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: queue }),
      });
    });

    await page.route("**/api/kitchen/*/status", async (route) => {
      const body = route.request().postDataJSON() as { status: string };
      queue[0] = {
        ...queue[0],
        status: body.status,
        updatedAt: "2026-12-23T10:04:00.000Z",
      };
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ success: true, data: queue[0] }),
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
