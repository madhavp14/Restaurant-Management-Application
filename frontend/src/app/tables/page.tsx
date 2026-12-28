"use client";

import { Suspense, useMemo, useState } from "react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { StaffShell } from "@/components/layout/StaffShell";
import { LoadingState } from "@/components/shared/ServiceStates";
import {
  Button,
  EmptyState,
  ErrorBanner,
  Modal,
  StatusBadge,
  type SharedStatusTone,
} from "@/components/ui";
import { useAuth } from "@/hooks/useAuth";
import { useFetch } from "@/hooks/useFetch";
import {
  createTable,
  fetchTables,
  updateTableStatus,
} from "@/lib/services/management-service";
import {
  TABLE_STATUSES,
  createTableSchema,
  type DiningTable,
  type TableStatus,
} from "@/types/management";

const TABLE_FILTER_VALUES = ["all", ...TABLE_STATUSES] as const;

const TABLE_STATUS_BADGE: Record<
  TableStatus,
  { label: string; tone: SharedStatusTone }
> = {
  free: { label: "Free", tone: "success" },
  reserved: { label: "Reserved", tone: "info" },
  occupied: { label: "Occupied", tone: "warning" },
  needs_cleaning: { label: "Needs Cleaning", tone: "danger" },
};

function TablesPageContent() {
  const { user } = useAuth();
  const canCreateTable = user?.role === "manager";
  const canUpdateStatus = user?.role === "manager" || user?.role === "waiter";
  const { data: tables, isLoading, error, reload, setData } = useFetch(fetchTables);
  const [statusFilter, setStatusFilter] = useQueryState(
    "status",
    parseAsStringLiteral(TABLE_FILTER_VALUES).withDefault("all")
  );
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [numberInput, setNumberInput] = useState("");
  const [capacityInput, setCapacityInput] = useState("4");
  const [sectionInput, setSectionInput] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const tableList = useMemo(() => tables ?? [], [tables]);

  const counts = useMemo(() => {
    const map: Record<"all" | TableStatus, number> = {
      all: tableList.length,
      free: 0,
      reserved: 0,
      occupied: 0,
      needs_cleaning: 0,
    };
    for (const table of tableList) {
      map[table.status] += 1;
    }
    return map;
  }, [tableList]);

  const filteredTables = useMemo(
    () =>
      statusFilter === "all"
        ? tableList
        : tableList.filter((table) => table.status === statusFilter),
    [tableList, statusFilter]
  );

  const handleStatusChange = async (table: DiningTable, nextStatus: TableStatus) => {
    setActionError(null);
    setUpdatingId(table.id);
    try {
      const updated = await updateTableStatus(table.id, nextStatus);
      setData((prev) =>
        (prev ?? []).map((entry) => (entry.id === table.id ? updated : entry))
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update table status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const handleAddTable = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    const parsed = createTableSchema.safeParse({
      number: numberInput,
      capacity: Number.parseInt(capacityInput, 10),
      section: sectionInput.trim() || undefined,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Check table details.");
      return;
    }

    setIsCreating(true);
    try {
      const created = await createTable(parsed.data);
      setData((prev) => [...(prev ?? []), created]);
      setNumberInput("");
      setCapacityInput("4");
      setSectionInput("");
      setAddOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not add table.");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#f0ede8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
            Dining Tables
          </h1>
          <p className="mt-1 text-sm text-[#5c5955]">
            Track seating capacity and update table turnover across the dining floor.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" onClick={() => void reload()}>
            Refresh
          </Button>
          {canCreateTable ? (
            <Button variant="accent" onClick={() => setAddOpen(true)}>
              Add Table
            </Button>
          ) : null}
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Filter tables by status"
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-5"
      >
        {TABLE_FILTER_VALUES.map((status) => {
          const active = statusFilter === status;
          const label =
            status === "all" ? "All" : TABLE_STATUS_BADGE[status].label;
          return (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => void setStatusFilter(status)}
              className={`flex min-h-16 flex-col justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                status === "all" ? "col-span-2 sm:col-span-1" : ""
              } ${
                active
                  ? "border-[#141413] bg-[#faf9f7]"
                  : "border-[#e6e2dc] bg-white hover:border-[#cfc9c0]"
              }`}
            >
              <span className="text-xs font-medium text-[#5c5955]">{label}</span>
              <span className="font-mono text-xl font-semibold tabular-nums text-[#141413]">
                {counts[status]}
              </span>
            </button>
          );
        })}
      </div>

      {actionError ? (
        <ErrorBanner title="Table update failed" message={actionError} />
      ) : null}

      {isLoading ? (
        <LoadingState label="Loading dining tables..." cardCount={3} />
      ) : error ? (
        <ErrorBanner
          title="Could not load tables"
          message={error}
          onRetry={() => void reload()}
        />
      ) : filteredTables.length === 0 ? (
        <EmptyState
          title="No dining tables found"
          description="Add floor tables or clear the active status filter."
          actionLabel={tableList.length === 0 ? "Add Table" : "Show All Tables"}
          onAction={() => {
            if (tableList.length === 0) setAddOpen(true);
            else void setStatusFilter("all");
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTables.map((table) => {
            const badge = TABLE_STATUS_BADGE[table.status];
            return (
              <article
                key={table.id}
                className="flex flex-col justify-between rounded-lg border border-[#e6e2dc] bg-white p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 border-b border-[#f0ede8] pb-3">
                    <div>
                      <h2 className="text-lg font-semibold text-[#141413]">
                        Table {table.number}
                      </h2>
                      <p className="text-xs text-[#5c5955]">
                        {table.capacity} seats
                        {table.section ? ` · ${table.section}` : ""}
                      </p>
                    </div>
                    <StatusBadge label={badge.label} tone={badge.tone} />
                  </div>
                </div>

                {canUpdateStatus ? (
                  <div className="mt-4">
                    <label
                      htmlFor={`table-status-${table.id}`}
                      className="block text-xs font-medium text-[#5c5955]"
                    >
                      Update Status
                    </label>
                    <select
                      id={`table-status-${table.id}`}
                      disabled={updatingId === table.id}
                      value={table.status}
                      onChange={(e) =>
                        void handleStatusChange(table, e.target.value as TableStatus)
                      }
                      className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-[#faf9f7] py-2 pl-3 pr-10 text-sm font-medium text-[#141413]"
                    >
                      {TABLE_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {TABLE_STATUS_BADGE[st].label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <Modal isOpen={addOpen} title="Add Dining Table" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleAddTable} className="space-y-4">
          <div>
            <label htmlFor="new-table-number" className="block text-sm font-medium text-[#141413]">
              Table Number
            </label>
            <input
              id="new-table-number"
              type="number"
              min={1}
              step={1}
              value={numberInput}
              onChange={(e) => setNumberInput(e.target.value)}
              placeholder="e.g. 11"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-2 font-mono text-sm"
            />
          </div>

          <div>
            <label htmlFor="new-table-capacity" className="block text-sm font-medium text-[#141413]">
              Seating Capacity
            </label>
            <input
              id="new-table-capacity"
              type="number"
              min={1}
              max={30}
              value={capacityInput}
              onChange={(e) => setCapacityInput(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-2 font-mono text-sm"
            />
          </div>

          <div>
            <label htmlFor="new-table-section" className="block text-sm font-medium text-[#141413]">
              Section (optional)
            </label>
            <input
              id="new-table-section"
              type="text"
              value={sectionInput}
              onChange={(e) => setSectionInput(e.target.value)}
              placeholder="Main Hall, Patio"
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] px-3 py-2 text-sm"
            />
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800"
            >
              {formError}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={isCreating}>
              {isCreating ? "Creating..." : "Create Table"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function TablesPage() {
  return (
    <StaffShell>
      <Suspense fallback={<LoadingState label="Loading dining tables..." cardCount={3} />}>
        <TablesPageContent />
      </Suspense>
    </StaffShell>
  );
}
