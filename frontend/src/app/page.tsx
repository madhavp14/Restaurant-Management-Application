import Link from "next/link";
import { StaffShell } from "@/components/layout/StaffShell";
import { getButtonClasses } from "@/components/ui/button-styles";

const WORKSPACE_SECTIONS = [
  {
    href: "/dashboard",
    title: "Dashboard",
    description: "Role-aware floor status, active tickets, and low-stock overview.",
  },
  {
    href: "/orders",
    title: "Order Management",
    description: "Create table tickets, review modifiers, and track readiness.",
  },
  {
    href: "/kitchen",
    title: "Kitchen Display",
    description: "Tablet Kanban board with timed preparation stages.",
  },
  {
    href: "/billing",
    title: "Billing & Split Checkout",
    description: "Equal or by-item splits in integer paise and sandbox payments.",
  },
  {
    href: "/menu",
    title: "Menu & Modifiers",
    description: "Manage dishes, modifier groups, pricing, and availability.",
  },
  {
    href: "/tables",
    title: "Dining Tables",
    description: "Monitor table occupancy and update seating readiness.",
  },
  {
    href: "/reservations",
    title: "Reservations",
    description: "Book tables with overlap checks and seat arriving guests.",
  },
  {
    href: "/inventory",
    title: "Ingredient Inventory",
    description: "Track kitchen stock levels and spot low-stock warnings.",
  },
  {
    href: "/reports",
    title: "Sales Reports",
    description: "Daily revenue totals, order counts, and top-selling items.",
  },
];

export default function Home() {
  return (
    <StaffShell>
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="flex flex-col gap-4 border-b border-[#f0ede8] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
              Passline POS Workspace
            </h1>
            <p className="mt-1 text-sm text-[#5c5955]">
              Coordinate dining tables, kitchen preparation, inventory, and checkout in one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/login" className={getButtonClasses({ variant: "secondary" })}>
              Staff Sign In
            </Link>
            <Link href="/orders" className={getButtonClasses({ variant: "accent" })}>
              Open Orders
            </Link>
          </div>
        </header>

        <section aria-label="Workspace modules" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {WORKSPACE_SECTIONS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex flex-col justify-between rounded-lg border border-[#e6e2dc] bg-white p-5 transition-colors hover:border-[#141413] hover:bg-[#faf9f7]"
            >
              <div>
                <h2 className="text-base font-semibold text-[#141413]">{item.title}</h2>
                <p className="mt-1.5 text-sm text-[#5c5955]">{item.description}</p>
              </div>
              <span className="mt-4 font-mono text-xs font-medium text-[#c2410c]">
                {item.href}
              </span>
            </Link>
          ))}
        </section>
      </div>
    </StaffShell>
  );
}
