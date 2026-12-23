import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import InventoryPage from "@/app/inventory/page";
import LoginPage from "@/app/login/page";
import MenuPage from "@/app/menu/page";
import ReportsPage from "@/app/reports/page";
import ReservationsPage from "@/app/reservations/page";
import { NotificationProvider } from "@/components/notifications/NotificationProvider";
import { AuthContext, type AuthContextValue } from "@/context/AuthContext";
import { ApiClientError } from "@/lib/api";
import * as managementService from "@/lib/services/management-service";

const pushMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/menu",
  useRouter: () => ({ push: pushMock, replace: pushMock }),
}));

vi.mock("socket.io-client", () => ({
  io: vi.fn(() => ({
    connected: false,
    active: false,
    on: vi.fn(),
    removeAllListeners: vi.fn(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    io: { on: vi.fn(), removeAllListeners: vi.fn() },
  })),
}));

function renderWithProviders(ui: React.ReactElement, authOverrides: Partial<AuthContextValue> = {}) {
  const authValue: AuthContextValue = {
    user: { id: "u-1", name: "Kavya", email: "manager@demo.test", role: "manager" },
    isLoading: false,
    login: vi.fn().mockResolvedValue({
      id: "u-1",
      name: "Kavya",
      email: "manager@demo.test",
      role: "manager",
    }),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    ...authOverrides,
  };

  return render(
    <NuqsTestingAdapter hasMemory>
      <AuthContext.Provider value={authValue}>
        <NotificationProvider>{ui}</NotificationProvider>
      </AuthContext.Provider>
    </NuqsTestingAdapter>
  );
}

describe("Kavya Frontend Modules (Forms, Empty & Error States)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    pushMock.mockReset();
  });

  it("validates login email & password and submits credentials", async () => {
    const user = userEvent.setup();
    const loginMock = vi.fn().mockResolvedValue({
      id: "u-1",
      name: "Aarav",
      email: "waiter@demo.test",
      role: "waiter",
    });

    renderWithProviders(<LoginPage />, { user: null, login: loginMock });

    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address");
    expect(loginMock).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Staff Email"), "waiter@demo.test");
    await user.type(screen.getByLabelText("Password"), "secret123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith({
        email: "waiter@demo.test",
        password: "secret123",
      });
      expect(pushMock).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("does not show dashboard or orders shortcuts on the login form", () => {
    renderWithProviders(<LoginPage />, { user: null });

    expect(screen.queryByRole("link", { name: "Open Dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Go to Orders" })).not.toBeInTheDocument();
  });

  it("redirects anonymous staff shell visits to login", async () => {
    renderWithProviders(<MenuPage />, { user: null });

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/login?next=%2Fmenu");
    });
  });

  it("renders Menu empty state and recovers on Retry after error", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(managementService, "fetchMenuItems")
      .mockRejectedValueOnce(new Error("Menu API offline"))
      .mockResolvedValueOnce([]);

    renderWithProviders(<MenuPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Menu API offline");
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("No menu items yet")).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("surfaces 409 overlap conflict clearly on Reservation form submission", async () => {
    const user = userEvent.setup();
    vi.spyOn(managementService, "fetchReservations").mockResolvedValue([]);
    vi.spyOn(managementService, "fetchTables").mockResolvedValue([
      { id: "tbl-1", number: "1", capacity: 4, status: "free" },
    ]);
    vi.spyOn(managementService, "createReservation").mockRejectedValue(
      new ApiClientError("Overlap conflict", 409, "RESERVATION_CONFLICT")
    );

    renderWithProviders(<ReservationsPage />);

    expect(await screen.findByText("No reservations found")).toBeInTheDocument();
    await user.click(
      screen.getAllByRole("button", { name: "New Reservation" })[0]
    );

    await user.type(screen.getByLabelText("Guest Name"), "Rohan Sharma");
    await user.click(screen.getByLabelText("Date & Time"));
    await user.click(screen.getByRole("button", { name: "Today" }));
    await user.click(screen.getByRole("button", { name: "Done" }));
    await user.click(screen.getByRole("button", { name: "Create Reservation" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "90-minute overlap window"
    );
  });

  it("highlights low-stock ingredients with accessible badge in InventoryPage", async () => {
    vi.spyOn(managementService, "fetchIngredients").mockResolvedValue([
      { id: "ing-1", name: "Paneer", unit: "kg", quantity: 2, lowStockThreshold: 5 },
      { id: "ing-2", name: "Basmati Rice", unit: "kg", quantity: 18, lowStockThreshold: 5 },
    ]);

    renderWithProviders(<InventoryPage />);

    expect(await screen.findByText("Paneer")).toBeInTheDocument();
    expect(screen.getByText("Low stock")).toBeInTheDocument();
    expect(screen.getByText("In stock")).toBeInTheDocument();
  });

  it("disables out-of-range dates between From Date and To Date in ReportsPage", async () => {
    const user = userEvent.setup();
    vi.spyOn(managementService, "fetchSalesReport").mockResolvedValue({
      totalRevenuePaise: 50000,
      totalOrders: 2,
      averageTicketPaise: 25000,
      daily: [],
    });
    vi.spyOn(managementService, "fetchTopItemsReport").mockResolvedValue([]);
    vi.spyOn(managementService, "fetchKitchenTimingReport").mockResolvedValue(null);

    renderWithProviders(<ReportsPage />);

    const fromTrigger = await screen.findByLabelText("From Date");
    await waitFor(() => {
      expect(fromTrigger.textContent).not.toContain("Select start date");
    });

    await user.click(fromTrigger);
    const allDays = screen
      .getAllByRole("button")
      .filter((btn) => /^\d{1,2}$/.test(btn.textContent ?? ""));
    expect(allDays.some((btn) => btn.hasAttribute("disabled"))).toBe(true);
  });
});
