"use client";

import { Suspense, useMemo, useState } from "react";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { StaffShell } from "@/components/layout/StaffShell";
import { MenuFormModal } from "@/components/menu/MenuFormModal";
import { LoadingState } from "@/components/shared/ServiceStates";
import { Button, EmptyState, ErrorBanner, StatusBadge } from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { useFetch } from "@/hooks/useFetch";
import { formatPaise } from "@/lib/formatters";
import {
  createMenuItem,
  deleteMenuItem,
  fetchMenuItems,
  toggleMenuItemAvailability,
  updateMenuItem,
} from "@/lib/services/management-service";
import type { MenuItemPayload, MenuItemRecord } from "@/types/management";

const AVAILABILITY_FILTERS = ["all", "available", "unavailable"] as const;

function MenuPageContent() {
  const { user } = useAuth();
  const canManageMenu = user?.role === "manager";
  const canToggleAvailability = user?.role === "manager" || user?.role === "kitchen";
  const { data: items, isLoading, error, reload, setData } = useFetch(fetchMenuItems);
  const [searchQuery, setSearchQuery] = useQueryState(
    "q",
    parseAsString.withDefault("")
  );
  const [categoryFilter, setCategoryFilter] = useQueryState(
    "category",
    parseAsString.withDefault("all")
  );
  const [availabilityFilter, setAvailabilityFilter] = useQueryState(
    "availability",
    parseAsStringLiteral(AVAILABILITY_FILTERS).withDefault("all")
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemRecord | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const menuList = useMemo(() => items ?? [], [items]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const item of menuList) {
      set.add(item.category);
    }
    return ["all", ...Array.from(set)];
  }, [menuList]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuList.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (availabilityFilter === "available" && !item.isAvailable) {
        return false;
      }
      if (availabilityFilter === "unavailable" && item.isAvailable) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.allergens.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [menuList, searchQuery, categoryFilter, availabilityFilter]);

  const handleSave = async (payload: MenuItemPayload, existingId?: string) => {
    if (existingId) {
      const updated = await updateMenuItem(existingId, payload);
      setData((prev) =>
        (prev ?? []).map((item) => (item.id === existingId ? updated : item))
      );
      return;
    }
    const created = await createMenuItem(payload);
    setData((prev) => [created, ...(prev ?? [])]);
  };

  const handleToggleAvailability = async (item: MenuItemRecord) => {
    setActionError(null);
    setBusyId(item.id);
    try {
      const updated = await toggleMenuItemAvailability(item.id, !item.isAvailable);
      setData((prev) =>
        (prev ?? []).map((entry) => (entry.id === item.id ? updated : entry))
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to update item availability."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: MenuItemRecord) => {
    setActionError(null);
    setBusyId(item.id);
    try {
      await deleteMenuItem(item.id);
      setData((prev) => (prev ?? []).filter((entry) => entry.id !== item.id));
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Failed to delete menu item."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#f0ede8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
            Menu & Modifiers
          </h1>
          <p className="mt-1 text-sm text-[#5c5955]">
            Manage dishes, pricing in ₹, modifier groups, and live kitchen availability.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" onClick={() => void reload()}>
            Refresh
          </Button>
          {canManageMenu ? (
            <Button
              variant="accent"
              onClick={() => {
                setEditingItem(null);
                setModalOpen(true);
              }}
            >
              Add Menu Item
            </Button>
          ) : null}
        </div>
      </header>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div>
            <label htmlFor="menu-category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="menu-category-filter"
              value={categoryFilter}
              onChange={(e) => void setCategoryFilter(e.target.value)}
              className="min-h-11 rounded-md border border-[#cfc9c0] bg-white py-2 pl-3 pr-10 text-sm font-medium text-[#141413]"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === "all" ? "All Categories" : cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="menu-availability-filter" className="sr-only">
              Filter by availability
            </label>
            <select
              id="menu-availability-filter"
              value={availabilityFilter}
              onChange={(e) =>
                void setAvailabilityFilter(
                  e.target.value as (typeof AVAILABILITY_FILTERS)[number]
                )
              }
              className="min-h-11 rounded-md border border-[#cfc9c0] bg-white py-2 pl-3 pr-10 text-sm font-medium text-[#141413]"
            >
              <option value="all">All Status</option>
              <option value="available">Available Only</option>
              <option value="unavailable">Sold Out Only</option>
            </select>
          </div>
        </div>

        <div className="w-full md:w-72">
          <label htmlFor="menu-search" className="sr-only">
            Search menu items
          </label>
          <input
            id="menu-search"
            type="search"
            value={searchQuery}
            onChange={(e) => void setSearchQuery(e.target.value || null)}
            placeholder="Search dish, category, or allergen..."
            className="min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3.5 py-2 text-sm text-[#141413] placeholder:text-[#5c5955]"
          />
        </div>
      </div>

      {actionError ? (
        <ErrorBanner title="Menu update error" message={actionError} />
      ) : null}

      {isLoading ? (
        <LoadingState label="Loading menu items..." cardCount={3} />
      ) : error ? (
        <ErrorBanner
          title="Could not load menu"
          message={error}
          onRetry={() => void reload()}
        />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          title={menuList.length === 0 ? "No menu items yet" : "No matching dishes"}
          description={
            menuList.length === 0
              ? "Add dishes and modifier groups to populate the floor ordering menu."
              : "Try clearing your search or category filter."
          }
          actionLabel={menuList.length === 0 ? "Add Menu Item" : "Reset Filters"}
          onAction={() => {
            if (menuList.length === 0) {
              setEditingItem(null);
              setModalOpen(true);
            } else {
              void setSearchQuery(null);
              void setCategoryFilter("all");
              void setAvailabilityFilter("all");
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-lg border border-[#e6e2dc] bg-white"
            >
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold text-[#141413]">
                      {item.name}
                    </h2>
                    <p className="text-xs text-[#5c5955]">
                      {item.category}
                      {item.prepTimeMins ? ` · ${item.prepTimeMins} min prep` : ""}
                    </p>
                  </div>
                  <StatusBadge
                    label={item.isAvailable ? "Available" : "Sold out"}
                    tone={item.isAvailable ? "success" : "danger"}
                  />
                </div>

                {item.description ? (
                  <p className="mt-2.5 text-sm text-[#5c5955]">{item.description}</p>
                ) : null}

                <p className="mt-3 font-mono text-lg font-semibold tabular-nums text-[#141413]">
                  {formatPaise(item.pricePaise)}
                </p>

                {item.modifierGroups.length > 0 ? (
                  <div className="mt-3 space-y-1 text-xs text-[#5c5955]">
                    <p className="font-semibold text-[#141413]">Modifier groups</p>
                    {item.modifierGroups.map((group, idx) => (
                      <p key={`${group.name}-${idx}`}>
                        {group.name}:{" "}
                        {group.options
                          .map((opt) =>
                            opt.pricePaise > 0
                              ? `${opt.name} (+${formatPaise(opt.pricePaise)})`
                              : opt.name
                          )
                          .join(", ")}
                      </p>
                    ))}
                  </div>
                ) : null}

                {item.allergens.length > 0 ? (
                  <p className="mt-2 text-xs font-medium text-amber-900">
                    Allergens: {item.allergens.join(", ")}
                  </p>
                ) : null}
              </div>

              {canToggleAvailability || canManageMenu ? (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f0ede8] bg-[#faf9f7] px-4 py-3">
                  {canToggleAvailability ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busyId === item.id}
                      onClick={() => void handleToggleAvailability(item)}
                    >
                      {item.isAvailable ? "Mark Sold Out" : "Mark Available"}
                    </Button>
                  ) : (
                    <span />
                  )}
                  {canManageMenu ? (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setEditingItem(item);
                          setModalOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        variant="dangerOutline"
                        size="sm"
                        disabled={busyId === item.id}
                        onClick={() => void handleDelete(item)}
                      >
                        Delete
                      </Button>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}

      {modalOpen ? (
        <MenuFormModal
          key={editingItem?.id ?? "new"}
          isOpen={modalOpen}
          initialItem={editingItem}
          onClose={() => setModalOpen(false)}
          onSave={handleSave}
        />
      ) : null}
    </div>
  );
}

export default function MenuPage() {
  return (
    <StaffShell>
      <Suspense fallback={<LoadingState label="Loading menu items..." cardCount={3} />}>
        <MenuPageContent />
      </Suspense>
    </StaffShell>
  );
}
