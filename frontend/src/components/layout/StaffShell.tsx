"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ConnectionBanner } from "@/components/notifications/ConnectionBanner";
import { useNotifications } from "@/components/notifications/NotificationProvider";
import { Button } from "@/components/ui/Button";
import { getButtonClasses } from "@/components/ui/button-styles";
import { AuthContext, type AuthUser } from "@/context/AuthContext";

export type NavIconKind =
  | "dashboard"
  | "orders"
  | "kitchen"
  | "billing"
  | "menu"
  | "tables"
  | "reservations"
  | "inventory"
  | "reports";

export interface StaffNavItem {
  href: string;
  label: string;
  icon: NavIconKind;
  group: "Service pass" | "Floor & stock";
  allowedRoles: Array<AuthUser["role"]>;
}

export const SERVICE_NAV_ITEMS: StaffNavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "dashboard", group: "Service pass", allowedRoles: ["diner", "waiter", "kitchen", "manager"] },
  { href: "/orders", label: "Orders", icon: "orders", group: "Service pass", allowedRoles: ["waiter", "kitchen", "manager"] },
  { href: "/kitchen", label: "Kitchen Display", icon: "kitchen", group: "Service pass", allowedRoles: ["waiter", "kitchen", "manager"] },
  { href: "/billing", label: "Billing", icon: "billing", group: "Service pass", allowedRoles: ["waiter", "manager"] },
  { href: "/menu", label: "Menu", icon: "menu", group: "Floor & stock", allowedRoles: ["diner", "waiter", "kitchen", "manager"] },
  { href: "/tables", label: "Tables", icon: "tables", group: "Floor & stock", allowedRoles: ["diner", "waiter", "kitchen", "manager"] },
  { href: "/reservations", label: "Reservations", icon: "reservations", group: "Floor & stock", allowedRoles: ["waiter", "manager"] },
  { href: "/inventory", label: "Inventory", icon: "inventory", group: "Floor & stock", allowedRoles: ["waiter", "kitchen", "manager"] },
  { href: "/reports", label: "Reports", icon: "reports", group: "Floor & stock", allowedRoles: ["manager"] },
];

function isRouteAllowedForRole(pathname: string, role?: AuthUser["role"]): boolean {
  if (!role) return true;
  const match = SERVICE_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  if (!match) return true;
  return match.allowedRoles.includes(role);
}

function BrandMark() {
  return (
    <svg
      className="h-7 w-7 shrink-0"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5 17.5C5 12.25 9.03 8 14 8C18.97 8 23 12.25 23 17.5"
        stroke="#141413"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M3.5 18.5H24.5"
        stroke="#141413"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="14" cy="5.5" r="2" fill="#c2410c" />
      <path
        d="M8.5 22.5H19.5"
        stroke="#c2410c"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function NavIcon({ icon, active }: { icon: NavIconKind; active: boolean }) {
  const stroke = active ? "#141413" : "#5c5955";
  if (icon === "dashboard") {
    return (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 18 18" fill="none" stroke={stroke} strokeWidth="1.6" aria-hidden="true">
        <rect x="2.5" y="2.5" width="5.5" height="5.5" rx="1" />
        <rect x="10" y="2.5" width="5.5" height="5.5" rx="1" />
        <rect x="2.5" y="10" width="5.5" height="5.5" rx="1" />
        <rect x="10" y="10" width="5.5" height="5.5" rx="1" />
      </svg>
    );
  }
  if (icon === "orders") {
    return (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 18 18" fill="none" stroke={stroke} strokeWidth="1.6" aria-hidden="true">
        <rect x="3" y="2.5" width="12" height="13" rx="2" />
        <path d="M6 6.5H12M6 9.5H12M6 12.5H9.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (icon === "kitchen") {
    return (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 18 18" fill="none" stroke={stroke} strokeWidth="1.6" aria-hidden="true">
        <rect x="2" y="3" width="4" height="12" rx="1" />
        <rect x="7" y="3" width="4" height="8.5" rx="1" />
        <rect x="12" y="3" width="4" height="10.5" rx="1" />
      </svg>
    );
  }
  if (icon === "billing") {
    return (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 18 18" fill="none" stroke={stroke} strokeWidth="1.6" aria-hidden="true">
        <path d="M4 2.5H14V15.5L11.5 14L9 15.5L6.5 14L4 15.5V2.5Z" strokeLinejoin="round" />
        <path d="M6.8 6.5H11.2M6.8 9.5H10" strokeLinecap="round" />
      </svg>
    );
  }
  if (icon === "menu") {
    return (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 18 18" fill="none" stroke={stroke} strokeWidth="1.6" aria-hidden="true">
        <path d="M4.5 2.5V8.5M6.5 2.5V6.5M2.5 2.5V6.5C2.5 7.6 3.4 8.5 4.5 8.5M4.5 8.5V15.5" strokeLinecap="round" />
        <path d="M12.5 2.5V15.5M12.5 2.5C14.2 3.2 15 5 15 7.2C15 8.8 14 10 12.5 10" strokeLinecap="round" />
      </svg>
    );
  }
  if (icon === "tables") {
    return (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 18 18" fill="none" stroke={stroke} strokeWidth="1.6" aria-hidden="true">
        <rect x="3" y="5" width="12" height="5" rx="1" />
        <path d="M5.5 10V15M12.5 10V15" strokeLinecap="round" />
      </svg>
    );
  }
  if (icon === "reservations") {
    return (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 18 18" fill="none" stroke={stroke} strokeWidth="1.6" aria-hidden="true">
        <rect x="2.5" y="3.5" width="13" height="12" rx="1.5" />
        <path d="M2.5 7.5H15.5M6 2V4.5M12 2V4.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (icon === "inventory") {
    return (
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 18 18" fill="none" stroke={stroke} strokeWidth="1.6" aria-hidden="true">
        <path d="M3 6.5L9 3L15 6.5V12.5L9 16L3 12.5V6.5Z" strokeLinejoin="round" />
        <path d="M3 6.5L9 10L15 6.5M9 10V16" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 18 18" fill="none" stroke={stroke} strokeWidth="1.6" aria-hidden="true">
      <path d="M3.5 14.5H14.5" strokeLinecap="round" />
      <path d="M5.5 14.5V9.5M9 14.5V5.5M12.5 14.5V7.5" strokeLinecap="round" />
    </svg>
  );
}

const NAV_GROUPS: Array<StaffNavItem["group"]> = ["Service pass", "Floor & stock"];

function NavLinkList({
  pathname,
  role,
  onNavigate,
}: {
  pathname: string;
  role?: AuthUser["role"];
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Staff workspace navigation" className="space-y-4">
      {NAV_GROUPS.map((group) => {
        const items = SERVICE_NAV_ITEMS.filter(
          (item) => item.group === group && (!role || item.allowedRoles.includes(role))
        );
        if (items.length === 0) return null;
        return (
          <div key={group} className="space-y-1">
            <p className="px-3 pb-1 text-xs font-medium text-[#5c5955]">{group}</p>
            {items.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex min-h-11 items-center justify-between rounded-lg px-3 py-2 text-sm transition-colors ${
                    isActive
                      ? "bg-[#e8e5df] font-semibold text-[#141413]"
                      : "font-medium text-[#5c5955] hover:bg-[#ebe8e2] hover:text-[#141413]"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <NavIcon icon={item.icon} active={isActive} />
                    <span>{item.label}</span>
                  </span>
                  {isActive ? (
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#c2410c]"
                    />
                  ) : null}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

function SidebarAccountCard({
  user,
  onLogout,
  onNavigate,
  tabIndex,
}: {
  user: AuthUser | null | undefined;
  onLogout: () => void;
  onNavigate?: () => void;
  tabIndex?: number;
}) {
  return (
    <div className="rounded-lg border border-[#e6e2dc] bg-[#faf9f7] p-2.5 text-xs">
      {user ? (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate font-semibold text-[#141413]">{user.name}</p>
            <p className="capitalize text-[#5c5955]">{user.role}</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            tabIndex={tabIndex}
            onClick={onLogout}
            className="shrink-0"
          >
            Sign out
          </Button>
        </div>
      ) : (
        <Link
          href="/login"
          tabIndex={tabIndex}
          onClick={onNavigate}
          className={getButtonClasses({
            variant: "primary",
            size: "sm",
            className: "w-full",
          })}
        >
          Staff Sign In
        </Link>
      )}
    </div>
  );
}

function getSectionLabel(pathname: string): string {
  const match = SERVICE_NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  return match?.label ?? "Workspace";
}

export function StaffShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/orders";
  const router = useRouter();
  const { connectionStatus, isPollingFallback } = useNotifications();
  const auth = useContext(AuthContext);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (auth && !auth.isLoading && !auth.user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [auth, pathname, router]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        menuTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    menuTriggerRef.current?.focus();
  };

  const handleLogout = async () => {
    if (!auth) return;
    await auth.logout();
    router.push("/login");
  };

  const sectionLabel = getSectionLabel(pathname);
  const roleAllowed = isRouteAllowedForRole(pathname, auth?.user?.role);
  const isDiner = auth?.user?.role === "diner";

  if (auth?.isLoading || (auth && !auth.user)) {
    return null;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f4f2ee] lg:flex-row">
      <aside className="sticky top-0 hidden h-screen max-h-screen w-[236px] shrink-0 flex-col justify-between overflow-y-auto bg-[#f4f2ee] px-3 py-4 lg:flex">
        <div>
          <Link href="/dashboard" className="mb-5 flex items-center gap-2.5 px-2">
            <BrandMark />
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold tracking-tight text-[#141413]">
                Passline POS
              </span>
              <span className="block truncate text-xs text-[#5c5955]">
                Floor & Pass
              </span>
            </div>
          </Link>

          <NavLinkList pathname={pathname} role={auth?.user?.role} />
        </div>

        <div className="mx-1">
          <SidebarAccountCard
            user={auth?.user}
            onLogout={() => void handleLogout()}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-12 items-center justify-between bg-[#f4f2ee] px-4 lg:px-5">
          <Link href="/dashboard" className="flex items-center gap-2.5 lg:hidden">
            <BrandMark />
            <span className="text-sm font-bold tracking-tight text-[#141413]">
              Passline POS
            </span>
          </Link>

          <div className="hidden items-center gap-2 text-xs text-[#5c5955] lg:flex">
            <span className="font-medium text-[#5c5955]">CM-PROJ-016</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-[#141413]">{sectionLabel}</span>
          </div>

          <div className="hidden items-center gap-3 text-xs text-[#5c5955] lg:flex">
            {!isDiner ? (
              <span className="font-mono tabular-nums">
                {connectionStatus === "connected" ? "Real-time sync" : "Polling fallback"}
              </span>
            ) : null}
          </div>

          <button
            ref={menuTriggerRef}
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-staff-nav-drawer"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="relative inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-[#cfc9c0] bg-white px-2.5 text-xs font-semibold text-[#141413] transition-colors before:absolute before:-inset-1.5 before:content-[''] hover:bg-[#faf9f7] lg:hidden"
          >
            <svg
              className="h-3.5 w-3.5 shrink-0"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="M2.5 4.5H13.5M2.5 8H13.5M2.5 11.5H13.5" strokeLinecap="round" />
            </svg>
            <span>Menu</span>
          </button>
        </header>

        <div
          id="mobile-staff-nav-drawer"
          role="dialog"
          aria-modal={mobileMenuOpen ? "true" : undefined}
          aria-hidden={!mobileMenuOpen}
          aria-label="Mobile navigation menu"
          onClick={(event) => {
            if (event.target === event.currentTarget && mobileMenuOpen) {
              closeMobileMenu();
            }
          }}
          className={`fixed inset-0 z-40 flex bg-[#141413]/40 transition-[opacity,visibility] duration-200 ease-in-out lg:hidden ${
            mobileMenuOpen
              ? "visible pointer-events-auto opacity-100"
              : "invisible pointer-events-none opacity-0"
          }`}
        >
          <div
            className={`flex h-full w-72 max-w-[85vw] flex-col justify-between overflow-y-auto bg-[#f4f2ee] p-4 shadow-xl transition-transform duration-200 ease-in-out ${
              mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            <div>
              <div className="mb-4 flex items-center justify-between border-b border-[#e6e2dc] pb-3">
                <div className="flex items-center gap-2">
                  <BrandMark />
                  <span className="text-sm font-bold text-[#141413]">
                    Passline POS
                  </span>
                </div>
                <button
                  type="button"
                  tabIndex={mobileMenuOpen ? 0 : -1}
                  onClick={closeMobileMenu}
                  className="inline-flex h-8 items-center justify-center rounded-md border border-[#cfc9c0] bg-white px-2.5 text-xs font-medium text-[#141413] hover:bg-[#faf9f7]"
                >
                  Close
                </button>
              </div>
              <NavLinkList
                pathname={pathname}
                role={auth?.user?.role}
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </div>

            <div className="mt-4 border-t border-[#e6e2dc] pt-3">
              <SidebarAccountCard
                user={auth?.user}
                tabIndex={mobileMenuOpen ? 0 : -1}
                onNavigate={() => setMobileMenuOpen(false)}
                onLogout={() => {
                  setMobileMenuOpen(false);
                  void handleLogout();
                }}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-1 flex-col overflow-x-clip bg-white lg:mr-2 lg:mb-2 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-[#e6e2dc]">
          {!isDiner ? (
            <ConnectionBanner
              status={connectionStatus}
              isPollingFallback={isPollingFallback}
            />
          ) : null}
          <main className="flex-1 p-4 sm:p-6">
            {roleAllowed ? (
              children
            ) : (
              <div className="mx-auto max-w-lg rounded-xl border border-[#e6e2dc] bg-[#faf9f7] p-6 text-center">
                <h1 className="text-lg font-semibold text-[#141413]">
                  Access restricted
                </h1>
                <p className="mt-2 text-sm text-[#5c5955]">
                  Your account ({auth?.user?.role}) does not have permission to view {sectionLabel}.
                </p>
                <div className="mt-4">
                  <Link
                    href="/dashboard"
                    className={getButtonClasses({ variant: "accent", size: "md" })}
                  >
                    Back to Dashboard
                  </Link>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
