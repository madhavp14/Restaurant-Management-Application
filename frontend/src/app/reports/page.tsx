"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { parseAsString, useQueryState } from "nuqs";
import { StaffShell } from "@/components/layout/StaffShell";
import { LoadingState } from "@/components/shared/ServiceStates";
import { Button, DataTable, DatePicker, EmptyState, ErrorBanner } from "@/components/ui";
import { formatPaise, formatShortDate, getTodayDateInputValue } from "@/lib/formatters";
import {
  fetchKitchenTimingReport,
  fetchSalesReport,
  fetchTopItemsReport,
} from "@/lib/services/management-service";
import type {
  KitchenTimingSummary,
  SalesReportSummary,
  TopSellingItem,
} from "@/types/management";

function getPastDateInputValue(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function ReportsPageContent() {
  const [fromQuery, setFromQuery] = useQueryState(
    "from",
    parseAsString.withDefault("")
  );
  const [toQuery, setToQuery] = useQueryState(
    "to",
    parseAsString.withDefault("")
  );
  const [defaultRange, setDefaultRange] = useState<{ from: string; to: string }>({
    from: "",
    to: "",
  });
  const [rangeError, setRangeError] = useState<string | null>(null);

  const [sales, setSales] = useState<SalesReportSummary | null>(null);
  const [topItems, setTopItems] = useState<TopSellingItem[]>([]);
  const [kitchenTiming, setKitchenTiming] = useState<KitchenTimingSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fromDate = fromQuery || defaultRange.from;
  const toDate = toQuery || defaultRange.to;

  const loadReports = useCallback(async (from: string, to: string) => {
    setError(null);
    try {
      const [salesData, topData, prepData] = await Promise.all([
        fetchSalesReport(from, to),
        fetchTopItemsReport(from, to),
        fetchKitchenTimingReport(),
      ]);
      setSales(salesData);
      setTopItems(topData);
      setKitchenTiming(prepData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sales reports.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const fallbackFrom = getPastDateInputValue(7);
    const fallbackTo = getTodayDateInputValue();
    const initialFrom = fromQuery || fallbackFrom;
    const initialTo = toQuery || fallbackTo;

    Promise.all([
      fetchSalesReport(initialFrom, initialTo),
      fetchTopItemsReport(initialFrom, initialTo),
      fetchKitchenTimingReport(),
    ])
      .then(([salesData, topData, prepData]) => {
        if (!active) return;
        setDefaultRange({ from: fallbackFrom, to: fallbackTo });
        setSales(salesData);
        setTopItems(topData);
        setKitchenTiming(prepData);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setDefaultRange({ from: fallbackFrom, to: fallbackTo });
          setError(err instanceof Error ? err.message : "Failed to load sales reports.");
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
    // Initial fetch runs once on mount; subsequent range changes use Apply Date Range.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const maxTopRevenuePaise = useMemo(() => {
    let max = 0;
    for (const item of topItems) {
      if (item.revenuePaise > max) max = item.revenuePaise;
    }
    return max;
  }, [topItems]);

  const handleApplyRange = (event: React.FormEvent) => {
    event.preventDefault();
    if (!fromDate || !toDate) {
      setRangeError("Select both a start date and an end date.");
      return;
    }
    if (fromDate > toDate) {
      setRangeError("Start date must be on or before the end date.");
      return;
    }
    setRangeError(null);
    setIsLoading(true);
    void loadReports(fromDate, toDate);
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#f0ede8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
            Sales & Service Reports
          </h1>
          <p className="mt-1 text-sm text-[#5c5955]">
            Daily revenue totals, order counts, and top-selling items across the selected window.
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            setIsLoading(true);
            void loadReports(fromDate, toDate);
          }}
        >
          Refresh
        </Button>
      </header>

      <form
        onSubmit={handleApplyRange}
        className="space-y-3 rounded-lg border border-[#e6e2dc] bg-[#faf9f7] p-4"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-52">
            <label htmlFor="report-from" className="block text-xs font-medium text-[#5c5955]">
              From Date
            </label>
            <div className="mt-1">
              <DatePicker
                id="report-from"
                value={fromDate}
                maxDate={toDate || undefined}
                invalid={Boolean(rangeError)}
                onChange={(next) => {
                  void setFromQuery(next || null);
                  if (toDate && next > toDate) {
                    setRangeError("Start date must be on or before the end date.");
                  } else {
                    setRangeError(null);
                  }
                }}
                placeholder="Select start date"
              />
            </div>
          </div>

          <div className="w-full sm:w-52">
            <label htmlFor="report-to" className="block text-xs font-medium text-[#5c5955]">
              To Date
            </label>
            <div className="mt-1">
              <DatePicker
                id="report-to"
                value={toDate}
                minDate={fromDate || undefined}
                invalid={Boolean(rangeError)}
                onChange={(next) => {
                  void setToQuery(next || null);
                  if (fromDate && next < fromDate) {
                    setRangeError("End date must be on or after the start date.");
                  } else {
                    setRangeError(null);
                  }
                }}
                placeholder="Select end date"
              />
            </div>
          </div>

          <Button type="submit" variant="primary">
            Apply Date Range
          </Button>
        </div>

        {rangeError ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
          >
            {rangeError}
          </div>
        ) : null}
      </form>

      {isLoading ? (
        <LoadingState label="Loading sales reports..." cardCount={3} />
      ) : error ? (
        <ErrorBanner
          title="Could not load reports"
          message={error}
          onRetry={() => {
            setIsLoading(true);
            void loadReports(fromDate, toDate);
          }}
        />
      ) : (
        <div className="space-y-6">
          <dl className="grid grid-cols-1 divide-y divide-[#e6e2dc] rounded-lg border border-[#e6e2dc] bg-[#faf9f7] sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
            <div className="px-4 py-3.5">
              <dt className="text-xs font-medium text-[#5c5955]">Total Revenue</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
                {formatPaise(sales?.totalRevenuePaise ?? 0)}
              </dd>
            </div>
            <div className="px-4 py-3.5">
              <dt className="text-xs font-medium text-[#5c5955]">Paid Orders</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
                {sales?.totalOrders ?? 0}
              </dd>
            </div>
            <div className="px-4 py-3.5">
              <dt className="text-xs font-medium text-[#5c5955]">Average Check</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
                {formatPaise(sales?.averageTicketPaise ?? 0)}
              </dd>
            </div>
            <div className="px-4 py-3.5">
              <dt className="text-xs font-medium text-[#5c5955]">Avg Kitchen Prep</dt>
              <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
                {kitchenTiming
                  ? `${kitchenTiming.averagePrepMins.toFixed(1)} min`
                  : "-"}
              </dd>
            </div>
          </dl>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section aria-labelledby="daily-sales-heading" className="lg:col-span-7">
              <h2
                id="daily-sales-heading"
                className="mb-3 text-base font-semibold text-[#141413]"
              >
                Daily Sales Breakdown
              </h2>
              {!sales || sales.daily.length === 0 ? (
                <EmptyState
                  title="No sales recorded in this range"
                  description="Completed bills in the selected date window will appear here."
                />
              ) : (
                <DataTable
                  caption="Daily sales summary"
                  rows={sales.daily}
                  getRowKey={(row, idx) => `${row.date}-${idx}`}
                  columns={[
                    {
                      key: "date",
                      header: "Date",
                      render: (row) => (
                        <span className="font-medium text-[#141413]">
                          {formatShortDate(row.date)}
                        </span>
                      ),
                    },
                    {
                      key: "orders",
                      header: "Orders",
                      align: "right",
                      render: (row) => row.orderCount,
                    },
                    {
                      key: "revenue",
                      header: "Revenue",
                      align: "right",
                      render: (row) => (
                        <span className="font-semibold text-[#141413]">
                          {formatPaise(row.revenuePaise)}
                        </span>
                      ),
                    },
                  ]}
                />
              )}
            </section>

            <section aria-labelledby="top-items-heading" className="lg:col-span-5">
              <h2
                id="top-items-heading"
                className="mb-3 text-base font-semibold text-[#141413]"
              >
                Top Selling Items
              </h2>
              {topItems.length === 0 ? (
                <EmptyState
                  title="No item sales data yet"
                  description="Item rankings appear once paid orders exist for the selected dates."
                />
              ) : (
                <div className="rounded-lg border border-[#e6e2dc] bg-white p-4">
                  <ul className="space-y-4">
                    {topItems.map((item) => {
                      const widthPct =
                        maxTopRevenuePaise > 0
                          ? Math.max(
                              6,
                              Math.round((item.revenuePaise / maxTopRevenuePaise) * 100)
                            )
                          : 0;
                      return (
                        <li key={item.menuItemId} className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2 text-sm">
                            <span className="font-medium text-[#141413]">
                              {item.name}
                            </span>
                            <span className="shrink-0 font-mono text-xs text-[#5c5955]">
                              {item.quantitySold} sold ·{" "}
                              <strong className="font-semibold text-[#141413]">
                                {formatPaise(item.revenuePaise)}
                              </strong>
                            </span>
                          </div>
                          <div
                            aria-hidden="true"
                            className="h-1.5 w-full overflow-hidden rounded-full bg-[#f0ede8]"
                          >
                            <div
                              style={{ width: `${widthPct}%` }}
                              className="h-full bg-[#c2410c]"
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <StaffShell>
      <Suspense fallback={<LoadingState label="Loading sales reports..." cardCount={3} />}>
        <ReportsPageContent />
      </Suspense>
    </StaffShell>
  );
}
