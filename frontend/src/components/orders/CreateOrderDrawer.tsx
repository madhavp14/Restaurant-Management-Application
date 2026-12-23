"use client";

import { useEffect, useMemo, useState } from "react";
import { ErrorState, LoadingState } from "@/components/shared/ServiceStates";
import { Button } from "@/components/ui";
import { formatPaise, sumPaise } from "@/lib/money";
import { ApiClientError } from "@/lib/services/api-client";
import {
  addOrderLines,
  createOrder,
  fetchOrderMenuOptions,
  fetchOrderTableOptions,
} from "@/lib/services/order-service";
import {
  createOrderSchema,
  type OrderItemModifier,
  type OrderMenuItem,
  type OrderTableOption,
  type OrderTicket,
} from "@/types/order";

interface DraftOrderLine {
  key: string;
  menuItem: OrderMenuItem;
  quantity: number;
  modifiers: OrderItemModifier[];
}

export function CreateOrderDrawer({
  isOpen,
  onClose,
  onOrderCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  onOrderCreated: (ticket: OrderTicket) => void;
}) {
  const [tables, setTables] = useState<OrderTableOption[]>([]);
  const [menuItems, setMenuItems] = useState<OrderMenuItem[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const [selectedTableId, setSelectedTableId] = useState("");
  const [draftLines, setDraftLines] = useState<DraftOrderLine[]>([]);
  const [ticketNotes, setTicketNotes] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadOptions = async () => {
    setIsLoadingOptions(true);
    setOptionsError(null);
    try {
      const [loadedTables, loadedMenu] = await Promise.all([
        fetchOrderTableOptions(),
        fetchOrderMenuOptions(),
      ]);
      setTables(loadedTables);
      setMenuItems(loadedMenu);
      setSelectedTableId((prev) => prev || loadedTables[0]?.id || "");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load tables and menu items.";
      setOptionsError(message);
    } finally {
      setIsLoadingOptions(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    let active = true;
    Promise.all([fetchOrderTableOptions(), fetchOrderMenuOptions()])
      .then(([loadedTables, loadedMenu]) => {
        if (!active) {
          return;
        }
        setTables(loadedTables);
        setMenuItems(loadedMenu);
        setOptionsError(null);
        setSelectedTableId((prev) => prev || loadedTables[0]?.id || "");
      })
      .catch((err) => {
        if (active) {
          setOptionsError(
            err instanceof Error ? err.message : "Failed to load tables and menu items."
          );
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingOptions(false);
        }
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const runningTotalPaise = useMemo(() => {
    return sumPaise(
      draftLines.map((line) => {
        const modSum = sumPaise(line.modifiers.map((m) => m.pricePaise));
        return (line.menuItem.pricePaise + modSum) * line.quantity;
      })
    );
  }, [draftLines]);

  if (!isOpen) {
    return null;
  }

  const addMenuItem = (item: OrderMenuItem) => {
    if (!item.isAvailable) {
      return;
    }
    setSubmitError(null);
    const defaultRequiredModifiers: OrderItemModifier[] = (item.modifierGroups ?? [])
      .filter((group) => group.required && group.options.length > 0)
      .map((group) => ({
        groupName: group.name,
        name: group.options[0].name,
        pricePaise: group.options[0].pricePaise,
      }));

    setDraftLines((prev) => {
      const existing = prev.find(
        (line) =>
          line.menuItem.id === item.id &&
          line.modifiers.length === defaultRequiredModifiers.length &&
          line.modifiers.every(
            (mod, idx) =>
              mod.groupName === defaultRequiredModifiers[idx]?.groupName &&
              mod.name === defaultRequiredModifiers[idx]?.name
          )
      );
      if (existing) {
        return prev.map((line) =>
          line.key === existing.key ? { ...line, quantity: line.quantity + 1 } : line
        );
      }
      return [
        ...prev,
        {
          key: `${item.id}-${Date.now()}-${prev.length}`,
          menuItem: item,
          quantity: 1,
          modifiers: defaultRequiredModifiers,
        },
      ];
    });
  };

  const updateLineQuantity = (key: string, delta: number) => {
    setDraftLines((prev) =>
      prev
        .map((line) =>
          line.key === key ? { ...line, quantity: line.quantity + delta } : line
        )
        .filter((line) => line.quantity > 0)
    );
  };

  const toggleLineModifier = (
    key: string,
    groupName: string,
    multiSelect: boolean,
    modifier: OrderItemModifier
  ) => {
    setDraftLines((prev) =>
      prev.map((line) => {
        if (line.key !== key) {
          return line;
        }
        const exists = line.modifiers.some(
          (m) => m.groupName === groupName && m.name === modifier.name
        );
        if (!multiSelect) {
          const withoutGroup = line.modifiers.filter((m) => m.groupName !== groupName);
          return {
            ...line,
            modifiers: exists ? withoutGroup : [...withoutGroup, { ...modifier, groupName }],
          };
        }
        return {
          ...line,
          modifiers: exists
            ? line.modifiers.filter(
                (m) => !(m.groupName === groupName && m.name === modifier.name)
              )
            : [...line.modifiers, { ...modifier, groupName }],
        };
      })
    );
  };

  const selectedTable = tables.find((t) => t.id === selectedTableId);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError(null);

    for (const line of draftLines) {
      for (const group of line.menuItem.modifierGroups ?? []) {
        if (
          group.required &&
          !line.modifiers.some((m) => m.groupName === group.name)
        ) {
          setSubmitError(
            `Select a "${group.name}" option for ${line.menuItem.name}.`
          );
          return;
        }
      }
    }

    const payload = {
      tableId: selectedTableId,
      lines: draftLines.map((line) => ({
        menuItemId: line.menuItem.id,
        quantity: line.quantity,
        modifiers: line.modifiers.map((m) => ({
          groupName: m.groupName ?? "Options",
          optionLabel: m.name,
        })),
      })),
      notes: ticketNotes.trim() || undefined,
    };

    const parsed = createOrderSchema.safeParse(payload);
    if (!parsed.success) {
      setSubmitError(parsed.error.issues[0]?.message ?? "Check order fields.");
      return;
    }

    setIsSubmitting(true);
    try {
      const created = selectedTable?.currentTicketId
        ? await addOrderLines(selectedTable.currentTicketId, parsed.data.lines)
        : await createOrder(parsed.data);
      const enriched: OrderTicket =
        selectedTable && (!created.tableNumber || created.tableNumber === "?")
          ? { ...created, tableNumber: selectedTable.number }
          : created;
      setDraftLines([]);
      setTicketNotes("");
      onOrderCreated(enriched);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "ITEM_UNAVAILABLE") {
        setSubmitError(
          "One or more selected menu items just sold out. Refresh menu options and remove unavailable items."
        );
        void loadOptions();
      } else {
        setSubmitError(err instanceof Error ? err.message : "Failed to submit order.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-order-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#e6e2dc] bg-[#141413] px-5 py-4 text-white">
          <h2 id="create-order-title" className="text-base font-semibold">
            New Table Order
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-white/25 bg-white/10 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            {isLoadingOptions ? (
              <LoadingState label="Loading tables and menu..." cardCount={2} />
            ) : optionsError ? (
              <ErrorState
                title="Unable to load menu or tables"
                message={optionsError}
                onRetry={loadOptions}
              />
            ) : (
              <>
                <div>
                  <label
                    htmlFor="order-table-select"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Table
                  </label>
                  <select
                    id="order-table-select"
                    value={selectedTableId}
                    onChange={(event) => setSelectedTableId(event.target.value)}
                    className="mt-1.5 block min-h-11 w-full rounded-md border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm text-slate-900"
                  >
                    <option value="">Select a table</option>
                    {tables.map((table) => (
                      <option key={table.id} value={table.id}>
                        Table {table.number} ({table.status.replace("_", " ")}
                        {table.currentTicketId ? " · add to active ticket" : ""})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Menu Items</h3>
                  {menuItems.length === 0 ? (
                    <p className="mt-2 text-sm text-slate-600">
                      No menu items available from the server.
                    </p>
                  ) : (
                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {menuItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          disabled={!item.isAvailable}
                          onClick={() => addMenuItem(item)}
                          className={`flex min-h-11 items-center justify-between rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                            item.isAvailable
                              ? "border-slate-200 bg-white text-slate-900 hover:border-slate-400 hover:bg-slate-50"
                              : "border-slate-200 bg-slate-100 text-slate-500 opacity-70"
                          }`}
                        >
                          <span className="min-w-0 pr-2">
                            <span className="block truncate font-medium">{item.name}</span>
                            <span className="block text-xs text-slate-600">
                              {item.isAvailable ? item.category : "Sold out"}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-xs font-semibold tabular-nums">
                            {formatPaise(item.pricePaise)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Selected Items ({draftLines.length})
                  </h3>
                  {draftLines.length === 0 ? (
                    <p className="mt-2 rounded-md border border-dashed border-slate-300 p-3 text-sm text-slate-600">
                      Select menu items above to build the ticket.
                    </p>
                  ) : (
                    <ul className="mt-2 space-y-3">
                      {draftLines.map((line) => (
                          <li
                            key={line.key}
                            className="rounded-md border border-slate-200 bg-slate-50 p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {line.menuItem.name}
                                </p>
                                <p className="font-mono text-xs text-slate-600">
                                  {formatPaise(line.menuItem.pricePaise)} each
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-label={`Decrease quantity for ${line.menuItem.name}`}
                                  onClick={() => updateLineQuantity(line.key, -1)}
                                  className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-300 bg-white text-base font-semibold text-slate-800 hover:bg-slate-100"
                                >
                                  -
                                </button>
                                <span className="min-w-6 text-center font-mono text-sm font-semibold">
                                  {line.quantity}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Increase quantity for ${line.menuItem.name}`}
                                  onClick={() => updateLineQuantity(line.key, 1)}
                                  className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-300 bg-white text-base font-semibold text-slate-800 hover:bg-slate-100"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            {(line.menuItem.modifierGroups ?? []).length > 0 ? (
                              <div className="mt-2.5 space-y-2">
                                {(line.menuItem.modifierGroups ?? []).map((group) => (
                                  <div key={group.name}>
                                    <p className="text-xs font-medium text-slate-700">
                                      {group.name}
                                      {group.required ? " (Required)" : ""}
                                    </p>
                                    <div className="mt-1 flex flex-wrap gap-2">
                                      {group.options.map((mod) => {
                                        const checked = line.modifiers.some(
                                          (m) =>
                                            m.groupName === group.name && m.name === mod.name
                                        );
                                        return (
                                          <label
                                            key={mod.id || mod.name}
                                            className="inline-flex min-h-11 items-center gap-1.5 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                                          >
                                            <input
                                              type={group.multiSelect ? "checkbox" : "radio"}
                                              name={`${line.key}-${group.name}`}
                                              checked={checked}
                                              onChange={() =>
                                                toggleLineModifier(
                                                  line.key,
                                                  group.name,
                                                  Boolean(group.multiSelect),
                                                  {
                                                    groupName: group.name,
                                                    name: mod.name,
                                                    pricePaise: mod.pricePaise,
                                                  }
                                                )
                                              }
                                            />
                                            <span>
                                              {mod.name}
                                              {mod.pricePaise > 0
                                                ? ` (+${formatPaise(mod.pricePaise)})`
                                                : ""}
                                            </span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : null}
                          </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="order-ticket-notes"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Kitchen Notes (optional)
                  </label>
                  <textarea
                    id="order-ticket-notes"
                    rows={2}
                    value={ticketNotes}
                    onChange={(event) => setTicketNotes(event.target.value)}
                    placeholder="Allergy or timing instructions..."
                    className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </>
            )}

            {submitError ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800"
              >
                {submitError}
              </div>
            ) : null}
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-[#e6e2dc] bg-[#faf9f7] px-5 py-4">
            <div>
              <span className="block text-xs text-[#5c5955]">Running total</span>
              <span className="font-mono text-lg font-semibold tabular-nums text-[#141413]">
                {formatPaise(runningTotalPaise)}
              </span>
            </div>
            <Button
              type="submit"
              variant="accent"
              disabled={isSubmitting || isLoadingOptions}
            >
              {isSubmitting ? "Placing Order..." : "Place Order"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
