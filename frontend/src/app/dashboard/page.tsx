"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { StaffShell } from "@/components/layout/StaffShell";
import { Button, EmptyState, ErrorBanner, StatusBadge, getButtonClasses } from "@/components/ui";
import { LoadingState } from "@/components/shared/ServiceStates";
import { useAuth } from "@/hooks/useAuth";
import { formatPaise, sumPaise } from "@/lib/formatters";
import {
  fetchIngredients,
  fetchReservations,
  fetchTables,
} from "@/lib/services/management-service";
import { fetchOrders } from "@/lib/services/order-service";
import type { DiningTable, IngredientRecord, ReservationRecord } from "@/types/management";
import type { OrderTicket } from "@/types/order";

const ROLE_ACTIONS: Record<string, Array<{ href: string; label: string }>> = {
  manager: [
    { href: "/orders", label: "Manage Orders" },
    { href: "/reports", label: "View Sales Reports" },
    { href: "/inventory", label: "Check Inventory" },
    { href: "/billing", label: "Open Billing" },
  ],
  waiter: [
    { href: "/orders", label: "Create / View Orders" },
    { href: "/tables", label: "Table Floor Grid" },
    { href: "/reservations", label: "Seat Reservations" },
    { href: "/billing", label: "Settle Check" },
  ],
  kitchen: [
    { href: "/kitchen", label: "Kitchen Display Board" },
    { href: "/inventory", label: "Ingredient Stock" },
    { href: "/menu", label: "Menu Availability" },
  ],
  diner: [
    { href: "/menu", label: "Browse Menu" },
    { href: "/tables", label: "View Tables" },
  ],
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderTicket[]>([]);
  const [tables, setTables] = useState<DiningTable[]>([]);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [ingredients, setIngredients] = useState<IngredientRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const activeRole = user?.role ?? "diner";
  const canViewOrders = ["waiter", "kitchen", "manager"].includes(activeRole);
  const canViewReservations = ["waiter", "manager"].includes(activeRole);
  const canViewInventory = ["kitchen", "manager"].includes(activeRole);

  const loadOverview = async () => {
    setIsLoading(true);
    setError(null);
    const [ordRes, tblRes, resRes, ingRes] = await Promise.allSettled([
      canViewOrders ? fetchOrders() : Promise.resolve([] as OrderTicket[]),
      fetchTables(),
      canViewReservations ? fetchReservations() : Promise.resolve([] as ReservationRecord[]),
      canViewInventory ? fetchIngredients() : Promise.resolve([] as IngredientRecord[]),
    ]);

    let successCount = 0;

    if (ordRes.status === "fulfilled") {
      setOrders(ordRes.value);
      successCount += 1;
    }
    if (tblRes.status === "fulfilled") {
      setTables(tblRes.value);
      successCount += 1;
    }
    if (resRes.status === "fulfilled") {
      setReservations(resRes.value);
      successCount += 1;
    }
    if (ingRes.status === "fulfilled") {
      setIngredients(ingRes.value);
      successCount += 1;
    }

    if (successCount === 0) {
      setError("Could not reach the restaurant server to load live floor metrics.");
    }
    setIsLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    let active = true;
    if (user.role === "diner") {
      fetchTables()
        .then((tbl) => {
          if (active) setTables(tbl);
        })
        .catch(() => {
          if (active) {
            setError("Could not reach the restaurant server to load table availability.");
          }
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
      return () => {
        active = false;
      };
    }
    Promise.allSettled([
      canViewOrders ? fetchOrders() : Promise.resolve([] as OrderTicket[]),
      fetchTables(),
      canViewReservations ? fetchReservations() : Promise.resolve([] as ReservationRecord[]),
      canViewInventory ? fetchIngredients() : Promise.resolve([] as IngredientRecord[]),
    ])
      .then(([ordRes, tblRes, resRes, ingRes]) => {
        if (!active) return;
        let ok = 0;
        if (ordRes.status === "fulfilled") {
          setOrders(ordRes.value);
          ok += 1;
        }
        if (tblRes.status === "fulfilled") {
          setTables(tblRes.value);
          ok += 1;
        }
        if (resRes.status === "fulfilled") {
          setReservations(resRes.value);
          ok += 1;
        }
        if (ingRes.status === "fulfilled") {
          setIngredients(ingRes.value);
          ok += 1;
        }
        if (ok === 0) {
          setError("Could not reach the restaurant server to load live floor metrics.");
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [canViewOrders, canViewReservations, canViewInventory]);

  const tableNumberMap = useMemo(
    () => new Map(tables.map((t) => [t.id, t.number])),
    [tables]
  );

  const activeOrders = useMemo(
    () => orders.filter((order) => order.status !== "served"),
    [orders]
  );
  const readyOrdersCount = useMemo(
    () => orders.filter((order) => order.status === "ready").length,
    [orders]
  );
  const occupiedTablesCount = useMemo(
    () => tables.filter((table) => table.status === "occupied").length,
    [tables]
  );
  const lowStockItems = useMemo(
    () => ingredients.filter((item) => item.quantity <= item.lowStockThreshold),
    [ingredients]
  );
  const activeReservations = useMemo(
    () => reservations.filter((item) => item.status === "confirmed"),
    [reservations]
  );

  const quickLinks = ROLE_ACTIONS[activeRole] ?? ROLE_ACTIONS.diner;

  return (
    <StaffShell>
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="flex flex-col gap-4 border-b border-[#f0ede8] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
                Floor & Kitchen Overview
              </h1>
              <StatusBadge
                label={user ? `${user.role} view` : "Staff preview"}
                tone="neutral"
              />
            </div>
            <p className="mt-1 text-sm text-[#5c5955]">
              {user
                ? `Signed in as ${user.name}. Live snapshot of tables, tickets, reservations, and stock.`
                : "Live snapshot of active service operations across the restaurant."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" onClick={() => void loadOverview()}>
              Refresh
            </Button>
            <Link
              href="/orders"
              className={getButtonClasses({ variant: "accent" })}
            >
              Open Orders
            </Link>
          </div>
        </header>

        {isLoading ? (
          <LoadingState label="Loading floor overview..." cardCount={3} />
        ) : error ? (
          <ErrorBanner
            title="Unable to load dashboard"
            message={error}
            onRetry={() => void loadOverview()}
          />
        ) : (
          <div className="space-y-6">
            <section aria-label="Live operational counts">
              <dl className="grid grid-cols-1 divide-y divide-[#e6e2dc] rounded-lg border border-[#e6e2dc] bg-[#faf9f7] sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
                <div className="px-4 py-3.5">
                  <dt className="text-xs font-medium text-[#5c5955]">Active Orders</dt>
                  <dd className="mt-1 flex items-baseline justify-between">
                    <span className="font-mono text-2xl font-semibold tabular-nums text-[#141413]">
                      {activeOrders.length}
                    </span>
                    <span className="font-mono text-xs text-[#5c5955]">
                      {readyOrdersCount} ready
                    </span>
                  </dd>
                </div>

                <div className="px-4 py-3.5">
                  <dt className="text-xs font-medium text-[#5c5955]">Open Ticket Value</dt>
                  <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
                    {formatPaise(sumPaise(activeOrders.map((o) => o.totalPaise)))}
                  </dd>
                </div>

                <div className="px-4 py-3.5">
                  <dt className="text-xs font-medium text-[#5c5955]">Tables Occupied</dt>
                  <dd className="mt-1 flex items-baseline justify-between">
                    <span className="font-mono text-2xl font-semibold tabular-nums text-[#141413]">
                      {occupiedTablesCount}
                    </span>
                    <span className="font-mono text-xs text-[#5c5955]">
                      of {tables.length} tables
                    </span>
                  </dd>
                </div>

                <div className="px-4 py-3.5">
                  <dt className="text-xs font-medium text-[#5c5955]">Low Stock Alerts</dt>
                  <dd className="mt-1 flex items-baseline justify-between">
                    <span
                      className={`font-mono text-2xl font-semibold tabular-nums ${
                        lowStockItems.length > 0 ? "text-[#c2410c]" : "text-[#141413]"
                      }`}
                    >
                      {lowStockItems.length}
                    </span>
                    <span className="font-mono text-xs text-[#5c5955]">
                      {activeReservations.length} confirmed bookings
                    </span>
                  </dd>
                </div>
              </dl>
            </section>

            <section aria-label="Role actions" className="space-y-3">
              <h2 className="text-sm font-semibold text-[#141413]">
                Quick Actions ({activeRole})
              </h2>
              <div className="flex flex-wrap gap-2.5">
                {quickLinks.map((action) => (
                  <Link
                    key={action.href}
                    href={action.href}
                    className="inline-flex min-h-11 items-center justify-center rounded-md border border-[#cfc9c0] bg-white px-4 py-2 text-sm font-medium text-[#141413] transition-colors hover:border-[#141413] hover:bg-[#faf9f7]"
                  >
                    {action.label}
                  </Link>
                ))}
              </div>
            </section>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {canViewReservations ? (
              <section
                aria-labelledby="dash-reservations-heading"
                className="rounded-lg border border-[#e6e2dc] bg-white p-5"
              >
                <div className="flex items-center justify-between border-b border-[#f0ede8] pb-3">
                  <h2
                    id="dash-reservations-heading"
                    className="text-base font-semibold text-[#141413]"
                  >
                    Upcoming Reservations
                  </h2>
                  <Link
                    href="/reservations"
                    className="text-xs font-semibold text-[#c2410c] hover:underline"
                  >
                    View all
                  </Link>
                </div>
                {activeReservations.length === 0 ? (
                  <div className="mt-4">
                    <EmptyState
                      title="No confirmed reservations"
                      description="Upcoming confirmed guest bookings will show here."
                    />
                  </div>
                ) : (
                  <ul className="mt-3 divide-y divide-[#f0ede8] text-sm">
                    {activeReservations.slice(0, 5).map((booking) => (
                      <li
                        key={booking.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div>
                          <p className="font-medium text-[#141413]">
                            {booking.guestName} · Party of {booking.partySize}
                          </p>
                          <p className="font-mono text-xs text-[#5c5955]">
                            Table {tableNumberMap.get(booking.tableId) ?? booking.tableNumber} ·{" "}
                            {new Date(booking.reservationTime).toLocaleTimeString("en-IN", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        </div>
                        <StatusBadge label="Confirmed" tone="info" />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              ) : null}

              {canViewInventory ? (
              <section
                aria-labelledby="dash-stock-heading"
                className="rounded-lg border border-[#e6e2dc] bg-white p-5"
              >
                <div className="flex items-center justify-between border-b border-[#f0ede8] pb-3">
                  <h2
                    id="dash-stock-heading"
                    className="text-base font-semibold text-[#141413]"
                  >
                    Ingredient Watchlist
                  </h2>
                  <Link
                    href="/inventory"
                    className="text-xs font-semibold text-[#c2410c] hover:underline"
                  >
                    Manage stock
                  </Link>
                </div>
                {lowStockItems.length === 0 ? (
                  <div className="mt-4">
                    <EmptyState
                      title="All ingredients stocked"
                      description="No ingredients are currently at or below their reorder threshold."
                    />
                  </div>
                ) : (
                  <ul className="mt-3 divide-y divide-[#f0ede8] text-sm">
                    {lowStockItems.slice(0, 5).map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <div>
                          <p className="font-medium text-[#141413]">{item.name}</p>
                          <p className="font-mono text-xs text-[#5c5955]">
                            {item.quantity} {item.unit} left (threshold:{" "}
                            {item.lowStockThreshold} {item.unit})
                          </p>
                        </div>
                        <StatusBadge label="Low stock" tone="warning" />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              ) : null}
            </div>
          </div>
        )}
      </div>
    </StaffShell>
  );
}
