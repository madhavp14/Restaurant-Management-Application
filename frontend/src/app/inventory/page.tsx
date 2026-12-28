"use client";

import { Suspense, useMemo, useState } from "react";
import { parseAsBoolean, useQueryState } from "nuqs";
import { StaffShell } from "@/components/layout/StaffShell";
import { LoadingState } from "@/components/shared/ServiceStates";
import {
  Button,
  DataTable,
  EmptyState,
  ErrorBanner,
  Modal,
  StatusBadge,
} from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { useFetch } from "@/hooks/useFetch";
import {
  createIngredient,
  fetchIngredients,
  updateIngredientStock,
} from "@/lib/services/management-service";
import {
  createIngredientSchema,
  type IngredientRecord,
} from "@/types/management";

function InventoryPageContent() {
  const { user } = useAuth();
  const canAddIngredient = user?.role === "manager";
  const canAdjustStock = user?.role === "manager" || user?.role === "kitchen";
  const { data: ingredients, isLoading, error, reload, setData } =
    useFetch(fetchIngredients);

  const [showLowOnly, setShowLowOnly] = useQueryState(
    "lowOnly",
    parseAsBoolean.withDefault(false)
  );
  const [editingItem, setEditingItem] = useState<IngredientRecord | null>(null);
  const [stockInput, setStockInput] = useState("");
  const [stockError, setStockError] = useState<string | null>(null);
  const [isUpdatingStock, setIsUpdatingStock] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUnit, setNewUnit] = useState("g");
  const [newQty, setNewQty] = useState("0");
  const [newThreshold, setNewThreshold] = useState("5");
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const list = useMemo(() => ingredients ?? [], [ingredients]);
  const lowStockCount = useMemo(
    () => list.filter((item) => item.quantity <= item.lowStockThreshold).length,
    [list]
  );

  const displayed = useMemo(
    () =>
      showLowOnly
        ? list.filter((item) => item.quantity <= item.lowStockThreshold)
        : list,
    [list, showLowOnly]
  );

  const handleOpenStockModal = (item: IngredientRecord) => {
    setEditingItem(item);
    setStockInput(String(item.quantity));
    setStockError(null);
  };

  const handleSaveStock = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingItem) return;
    setStockError(null);

    const parsed = Number.parseFloat(stockInput);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setStockError("Enter a valid non-negative stock quantity.");
      return;
    }

    setIsUpdatingStock(true);
    try {
      const updated = await updateIngredientStock(editingItem.id, parsed);
      setData((prev) =>
        (prev ?? []).map((entry) => (entry.id === editingItem.id ? updated : entry))
      );
      setEditingItem(null);
    } catch (err) {
      setStockError(err instanceof Error ? err.message : "Could not update stock.");
    } finally {
      setIsUpdatingStock(false);
    }
  };

  const handleCreateIngredient = async (event: React.FormEvent) => {
    event.preventDefault();
    setCreateError(null);

    const parsed = createIngredientSchema.safeParse({
      name: newName,
      unit: newUnit,
      quantity: Number.parseFloat(newQty),
      lowStockThreshold: Number.parseFloat(newThreshold),
    });

    if (!parsed.success) {
      setCreateError(parsed.error.issues[0]?.message ?? "Check ingredient fields.");
      return;
    }

    setIsCreating(true);
    try {
      const created = await createIngredient(parsed.data);
      setData((prev) => [created, ...(prev ?? [])]);
      setNewName("");
      setNewQty("0");
      setNewThreshold("5");
      setAddOpen(false);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : "Could not add ingredient."
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#f0ede8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
            Ingredient Inventory
          </h1>
          <p className="mt-1 text-sm text-[#5c5955]">
            Monitor kitchen stock quantities and replenish ingredients before items sell out.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" onClick={() => void reload()}>
            Refresh
          </Button>
          {canAddIngredient ? (
            <Button variant="accent" onClick={() => setAddOpen(true)}>
              Add Ingredient
            </Button>
          ) : null}
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            variant={!showLowOnly ? "primary" : "secondary"}
            onClick={() => void setShowLowOnly(false)}
          >
            All Ingredients ({list.length})
          </Button>
          <Button
            variant={showLowOnly ? "accent" : "secondary"}
            onClick={() => void setShowLowOnly(true)}
          >
            Low Stock ({lowStockCount})
          </Button>
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading ingredient stock..." cardCount={3} />
      ) : error ? (
        <ErrorBanner
          title="Could not load inventory"
          message={error}
          onRetry={() => void reload()}
        />
      ) : displayed.length === 0 ? (
        <EmptyState
          title={showLowOnly ? "No low-stock ingredients" : "No ingredients tracked yet"}
          description={
            showLowOnly
              ? "All ingredients are above their reorder thresholds."
              : "Add kitchen ingredients to track stock deductions as orders arrive."
          }
          actionLabel={showLowOnly ? "Show All Ingredients" : "Add Ingredient"}
          onAction={() => {
            if (showLowOnly) void setShowLowOnly(false);
            else setAddOpen(true);
          }}
        />
      ) : (
        <DataTable
          caption="Ingredient stock levels"
          rows={displayed}
          getRowKey={(row) => row.id}
          columns={[
            {
              key: "name",
              header: "Ingredient",
              render: (row) => (
                <span className="font-semibold text-[#141413]">{row.name}</span>
              ),
            },
            {
              key: "quantity",
              header: "In Stock",
              align: "right",
              render: (row) => (
                <span className="font-semibold text-[#141413]">
                  {row.quantity} {row.unit}
                </span>
              ),
            },
            {
              key: "threshold",
              header: "Reorder At",
              align: "right",
              render: (row) => (
                <span className="text-[#5c5955]">
                  {row.lowStockThreshold} {row.unit}
                </span>
              ),
            },
            {
              key: "status",
              header: "Status",
              render: (row) => {
                const isLow = row.quantity <= row.lowStockThreshold;
                return (
                  <StatusBadge
                    label={isLow ? "Low stock" : "In stock"}
                    tone={isLow ? "warning" : "success"}
                  />
                );
              },
            },
            {
              key: "action",
              header: "Update",
              align: "right",
              render: (row) =>
                canAdjustStock ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleOpenStockModal(row)}
                  >
                    Adjust Stock
                  </Button>
                ) : null,
            },
          ]}
        />
      )}

      <Modal
        isOpen={Boolean(editingItem)}
        title={editingItem ? `Adjust Stock: ${editingItem.name}` : "Adjust Stock"}
        onClose={() => setEditingItem(null)}
      >
        <form onSubmit={handleSaveStock} className="space-y-4">
          <div>
            <label htmlFor="adjust-stock-qty" className="block text-sm font-medium text-[#141413]">
              New Quantity ({editingItem?.unit})
            </label>
            <input
              id="adjust-stock-qty"
              type="number"
              step="any"
              min={0}
              value={stockInput}
              onChange={(e) => setStockInput(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-2 font-mono text-sm"
            />
          </div>

          {stockError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800"
            >
              {stockError}
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingItem(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={isUpdatingStock}>
              {isUpdatingStock ? "Updating..." : "Save Quantity"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={addOpen} title="Add Ingredient" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleCreateIngredient} className="space-y-4">
          <div>
            <label htmlFor="ing-name" className="block text-sm font-medium text-[#141413]">
              Ingredient Name
            </label>
            <input
              id="ing-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Paneer"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="ing-unit" className="block text-sm font-medium text-[#141413]">
                Unit
              </label>
              <select
                id="ing-unit"
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white py-2 pl-3 pr-8 text-sm text-[#141413]"
              >
                <option value="g">g (grams)</option>
                <option value="ml">ml (milliliters)</option>
                <option value="pcs">pcs (pieces)</option>
              </select>
            </div>
            <div>
              <label htmlFor="ing-qty" className="block text-sm font-medium text-[#141413]">
                Starting Qty
              </label>
              <input
                id="ing-qty"
                type="number"
                step="any"
                min={0}
                value={newQty}
                onChange={(e) => setNewQty(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="ing-threshold" className="block text-sm font-medium text-[#141413]">
                Alert At
              </label>
              <input
                id="ing-threshold"
                type="number"
                step="any"
                min={0}
                value={newThreshold}
                onChange={(e) => setNewThreshold(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          {createError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800"
            >
              {createError}
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={isCreating}>
              {isCreating ? "Adding..." : "Save Ingredient"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function InventoryPage() {
  return (
    <StaffShell>
      <Suspense fallback={<LoadingState label="Loading ingredient stock..." cardCount={3} />}>
        <InventoryPageContent />
      </Suspense>
    </StaffShell>
  );
}
