"use client";

import { useMemo, useState } from "react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { Button } from "@/components/ui";
import { formatPaise, splitPaiseEqually, sumPaise } from "@/lib/money";
import {
  SPLIT_MODES,
  splitBillRequestSchema,
  type Bill,
  type SplitBillRequest,
} from "@/types/billing";

const QUICK_GUEST_COUNTS = [2, 3, 4] as const;

const GUEST_BAR_COLORS = [
  "bg-[#141413]",
  "bg-[#c2410c]",
  "bg-sky-700",
  "bg-emerald-700",
  "bg-amber-600",
  "bg-stone-500",
];

export function SplitPaymentForm({
  bill,
  isSubmitting = false,
  onApplySplit,
}: {
  bill: Bill;
  isSubmitting?: boolean;
  onApplySplit: (payload: SplitBillRequest) => Promise<void> | void;
}) {
  const [mode, setMode] = useQueryState(
    "splitMode",
    parseAsStringLiteral(SPLIT_MODES).withDefault("equal")
  );
  const [equalCountInput, setEqualCountInput] = useState("2");
  const [guestCount, setGuestCount] = useState(2);
  const [itemAssignments, setItemAssignments] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    bill.items.forEach((item, index) => {
      initial[item.id] = index % 2;
    });
    return initial;
  });
  const [validationError, setValidationError] = useState<string | null>(null);

  const parsedEqualCount = Number.parseInt(equalCountInput, 10);
  const isEqualCountValid =
    Number.isInteger(parsedEqualCount) && parsedEqualCount >= 1 && parsedEqualCount <= 20;

  const equalShares = useMemo(() => {
    if (!isEqualCountValid) {
      return [];
    }
    return splitPaiseEqually(bill.totalPaise, parsedEqualCount);
  }, [bill.totalPaise, isEqualCountValid, parsedEqualCount]);

  // Distribute extra tax/service charges equally in integer paise across guests
  // so the sum of by-item splits always reconciles to bill.totalPaise.
  const byItemAllocations = useMemo(() => {
    const itemBuckets = Array.from({ length: guestCount }, () => ({
      itemsTotalPaise: 0,
      itemIds: [] as string[],
    }));

    for (const item of bill.items) {
      const assignedGuest = itemAssignments[item.id];
      if (
        typeof assignedGuest === "number" &&
        assignedGuest >= 0 &&
        assignedGuest < guestCount
      ) {
        itemBuckets[assignedGuest].itemsTotalPaise += item.lineTotalPaise;
        itemBuckets[assignedGuest].itemIds.push(item.id);
      }
    }

    const itemsSumPaise = sumPaise(bill.items.map((i) => i.lineTotalPaise));
    const netAdjustmentPaise = bill.totalPaise - itemsSumPaise;
    const adjustmentShares =
      netAdjustmentPaise > 0
        ? splitPaiseEqually(netAdjustmentPaise, guestCount)
        : netAdjustmentPaise < 0
          ? splitPaiseEqually(Math.abs(netAdjustmentPaise), guestCount).map((v) => -v)
          : Array.from({ length: guestCount }, () => 0);

    return itemBuckets.map((bucket, idx) => ({
      label: `Guest ${idx + 1}`,
      amountPaise: Math.max(0, bucket.itemsTotalPaise + adjustmentShares[idx]),
      itemIds: bucket.itemIds,
    }));
  }, [bill.items, bill.totalPaise, guestCount, itemAssignments]);

  const unassignedCount = useMemo(() => {
    return bill.items.filter((item) => {
      const guest = itemAssignments[item.id];
      return typeof guest !== "number" || guest < 0 || guest >= guestCount;
    }).length;
  }, [bill.items, guestCount, itemAssignments]);

  const byItemTotalPaise = useMemo(
    () => sumPaise(byItemAllocations.map((entry) => entry.amountPaise)),
    [byItemAllocations]
  );

  const visualBarSegments = useMemo(() => {
    if (bill.totalPaise <= 0) {
      return [];
    }
    const source =
      mode === "equal"
        ? equalShares.map((amountPaise, idx) => ({
            label: `Guest ${idx + 1}`,
            amountPaise,
          }))
        : byItemAllocations.map((entry) => ({
            label: entry.label,
            amountPaise: entry.amountPaise,
          }));

    return source
      .filter((seg) => seg.amountPaise > 0)
      .map((seg, idx) => ({
        ...seg,
        widthPct: Math.max(4, Math.round((seg.amountPaise / bill.totalPaise) * 100)),
        colorClass: GUEST_BAR_COLORS[idx % GUEST_BAR_COLORS.length],
      }));
  }, [bill.totalPaise, byItemAllocations, equalShares, mode]);

  const isDisabled = bill.status !== "unpaid" || bill.remainingPaise <= 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setValidationError(null);

    if (isDisabled) {
      setValidationError(
        bill.status === "paid" || bill.remainingPaise <= 0
          ? "This bill is already paid in full."
          : "Cannot re-split a bill after a partial payment has been recorded."
      );
      return;
    }

    if (mode === "equal") {
      if (!isEqualCountValid) {
        setValidationError("Enter a whole number of guests between 1 and 20.");
        return;
      }

      const totalAllocated = sumPaise(equalShares);
      if (totalAllocated !== bill.totalPaise) {
        setValidationError("Equal split total does not match the bill total.");
        return;
      }

      const payload: SplitBillRequest = {
        mode: "equal",
        count: parsedEqualCount,
      };

      const parsed = splitBillRequestSchema.safeParse(payload);
      if (!parsed.success) {
        setValidationError(parsed.error.issues[0]?.message ?? "Invalid split configuration.");
        return;
      }

      await onApplySplit(parsed.data);
      return;
    }

    if (unassignedCount > 0) {
      setValidationError(
        `Assign all ${unassignedCount} remaining item(s) to a guest before applying the split.`
      );
      return;
    }

    const nonEmptySplits = byItemAllocations.filter((entry) => entry.amountPaise > 0);
    if (nonEmptySplits.length === 0) {
      setValidationError("Assign at least one item to a guest.");
      return;
    }

    const allocatedTotal = sumPaise(nonEmptySplits.map((entry) => entry.amountPaise));
    if (allocatedTotal !== bill.totalPaise) {
      setValidationError(
        `Split allocations (${formatPaise(allocatedTotal)}) must equal bill total (${formatPaise(bill.totalPaise)}).`
      );
      return;
    }

    const payload: SplitBillRequest = {
      mode: "by_item",
      splits: nonEmptySplits.map((entry) => ({
        label: entry.label,
        amount: entry.amountPaise,
      })),
    };

    const parsed = splitBillRequestSchema.safeParse(payload);
    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? "Invalid item split.");
      return;
    }

    await onApplySplit(parsed.data);
  };

  return (
    <section
      aria-labelledby="split-payment-heading"
      className="rounded-lg border border-[#e6e2dc] bg-white p-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3">
        <div>
          <h2 id="split-payment-heading" className="text-base font-semibold text-[#141413]">
            Split Bill
          </h2>
          <p className="mt-0.5 text-sm text-[#5c5955]">
            Divide{" "}
            <span className="font-mono font-semibold text-[#141413]">
              {formatPaise(bill.totalPaise)}
            </span>{" "}
            equally or assign individual items.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div
          role="tablist"
          aria-label="Split payment mode"
          className="flex gap-6 border-b border-[#e6e2dc]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "equal"}
            onClick={() => {
              void setMode("equal");
              setValidationError(null);
            }}
            className={`relative min-h-11 px-1 pb-2.5 pt-1 text-sm font-semibold transition-colors ${
              mode === "equal"
                ? "text-[#141413]"
                : "text-[#5c5955] hover:text-[#141413]"
            }`}
          >
            Equal Split
            {mode === "equal" ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-[#c2410c]"
              />
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "by_item"}
            onClick={() => {
              void setMode("by_item");
              setValidationError(null);
            }}
            className={`relative min-h-11 px-1 pb-2.5 pt-1 text-sm font-semibold transition-colors ${
              mode === "by_item"
                ? "text-[#141413]"
                : "text-[#5c5955] hover:text-[#141413]"
            }`}
          >
            Split by Item
            {mode === "by_item" ? (
              <span
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-[#c2410c]"
              />
            ) : null}
          </button>
        </div>

        {visualBarSegments.length > 0 ? (
          <div>
            <div className="flex items-center justify-between text-xs text-[#5c5955]">
              <span>Guest share proportion</span>
              <span className="font-mono tabular-nums text-[#141413]">
                {visualBarSegments.length} share{visualBarSegments.length === 1 ? "" : "s"}
              </span>
            </div>
            <div
              aria-hidden="true"
              className="mt-1.5 flex h-2 w-full gap-0.5 overflow-hidden rounded-full bg-[#f0ede8]"
            >
              {visualBarSegments.map((seg) => (
                <span
                  key={seg.label}
                  style={{ width: `${seg.widthPct}%` }}
                  className={seg.colorClass}
                />
              ))}
            </div>
          </div>
        ) : null}

        {mode === "equal" ? (
          <div className="space-y-3">
            <div>
              <label
                htmlFor="equal-split-guests"
                className="block text-sm font-medium text-[#141413]"
              >
                Number of Guests
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  id="equal-split-guests"
                  type="number"
                  min={1}
                  max={20}
                  step={1}
                  disabled={isDisabled}
                  value={equalCountInput}
                  onChange={(event) => {
                    setEqualCountInput(event.target.value);
                    setValidationError(null);
                  }}
                  className="min-h-11 w-24 rounded-md border border-[#cfc9c0] bg-white px-3 py-2 font-mono text-sm font-semibold text-[#141413]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_GUEST_COUNTS.map((count) => {
                    const selected = parsedEqualCount === count;
                    return (
                      <Button
                        key={count}
                        variant={selected ? "primary" : "secondary"}
                        size="sm"
                        disabled={isDisabled}
                        onClick={() => {
                          setEqualCountInput(String(count));
                          setValidationError(null);
                        }}
                      >
                        {count} Guests
                      </Button>
                    );
                  })}
                </div>
              </div>
            </div>

            {isEqualCountValid ? (
              <div className="rounded-lg border border-[#e6e2dc] bg-[#faf9f7] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#5c5955]">
                    Equal Share Breakdown ({parsedEqualCount} guests)
                  </p>
                  <span className="rounded bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-800">
                    Exact match
                  </span>
                </div>
                <ul className="mt-2 divide-y divide-[#f0ede8] text-sm">
                  {equalShares.map((share, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between py-1.5 font-medium text-[#141413]"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full ${GUEST_BAR_COLORS[idx % GUEST_BAR_COLORS.length]}`}
                        />
                        <span>Guest {idx + 1}</span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-[#141413]">
                        {formatPaise(share)}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 flex justify-between border-t border-[#e6e2dc] pt-2 text-xs font-semibold text-[#141413]">
                  <span>Reconciled Total</span>
                  <span className="font-mono tabular-nums">
                    {formatPaise(sumPaise(equalShares))}
                  </span>
                </p>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#141413]">
                Guests: {guestCount}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isDisabled || guestCount <= 2}
                  onClick={() => {
                    const nextCount = Math.max(2, guestCount - 1);
                    setGuestCount(nextCount);
                    setItemAssignments((prev) => {
                      const updated: Record<string, number> = {};
                      for (const [key, val] of Object.entries(prev)) {
                        updated[key] = val >= nextCount ? nextCount - 1 : val;
                      }
                      return updated;
                    });
                  }}
                >
                  Remove Guest
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isDisabled || guestCount >= 10}
                  onClick={() => setGuestCount((prev) => Math.min(10, prev + 1))}
                >
                  Add Guest
                </Button>
              </div>
            </div>

            <ul className="divide-y divide-[#f0ede8] rounded-lg border border-[#e6e2dc]">
              {bill.items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#141413]">
                      {item.quantity}x {item.nameSnapshot}
                    </p>
                    <p className="font-mono text-xs tabular-nums text-[#5c5955]">
                      {formatPaise(item.lineTotalPaise)}
                    </p>
                  </div>
                  <div>
                    <label htmlFor={`assign-${item.id}`} className="sr-only">
                      Assign {item.nameSnapshot} to guest
                    </label>
                    <select
                      id={`assign-${item.id}`}
                      disabled={isDisabled}
                      value={itemAssignments[item.id] ?? ""}
                      onChange={(event) => {
                        const val = Number.parseInt(event.target.value, 10);
                        setItemAssignments((prev) => ({
                          ...prev,
                          [item.id]: Number.isNaN(val) ? -1 : val,
                        }));
                        setValidationError(null);
                      }}
                      className="min-h-11 w-full rounded-md border border-[#cfc9c0] bg-[#faf9f7] py-1.5 pl-3 pr-10 text-sm font-medium text-[#141413] sm:w-auto"
                    >
                      <option value="">Unassigned</option>
                      {Array.from({ length: guestCount }, (_, idx) => (
                        <option key={idx} value={idx}>
                          Guest {idx + 1}
                        </option>
                      ))}
                    </select>
                  </div>
                </li>
              ))}
            </ul>

            <div className="rounded-lg border border-[#e6e2dc] bg-[#faf9f7] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#5c5955]">
                  By-Item Allocation Summary
                </p>
                {unassignedCount === 0 && byItemTotalPaise === bill.totalPaise ? (
                  <span className="rounded bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-800">
                    Reconciled
                  </span>
                ) : (
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-900">
                    {unassignedCount} unassigned
                  </span>
                )}
              </div>
              <ul className="mt-2 divide-y divide-[#f0ede8] text-sm">
                {byItemAllocations.map((entry, idx) => (
                  <li
                    key={entry.label}
                    className="flex items-center justify-between py-1.5 font-medium text-[#141413]"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 rounded-full ${GUEST_BAR_COLORS[idx % GUEST_BAR_COLORS.length]}`}
                      />
                      <span>
                        {entry.label} ({entry.itemIds.length} item
                        {entry.itemIds.length === 1 ? "" : "s"})
                      </span>
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[#141413]">
                      {formatPaise(entry.amountPaise)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 flex justify-between border-t border-[#e6e2dc] pt-2 text-xs font-semibold text-[#141413]">
                <span>Allocated / Bill Total</span>
                <span className="font-mono tabular-nums">
                  {formatPaise(byItemTotalPaise)} / {formatPaise(bill.totalPaise)}
                </span>
              </p>
            </div>
          </div>
        )}

        {validationError ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800"
          >
            {validationError}
          </div>
        ) : null}

        <Button
          type="submit"
          variant="primary"
          disabled={isDisabled || isSubmitting}
          className="w-full"
        >
          {isSubmitting ? "Saving Split..." : "Apply Split Allocation"}
        </Button>
      </form>
    </section>
  );
}
