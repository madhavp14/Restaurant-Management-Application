"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { parseAsString, useQueryState } from "nuqs";
import { BillDetails } from "@/components/billing/BillDetails";
import { PaymentForm } from "@/components/billing/PaymentForm";
import { PaymentSummary } from "@/components/billing/PaymentSummary";
import { SplitPaymentForm } from "@/components/billing/SplitPaymentForm";
import { StaffShell } from "@/components/layout/StaffShell";
import { BillStatusBadge } from "@/components/shared/OrderStatusBadge";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "@/components/shared/ServiceStates";
import { Button } from "@/components/ui";
import { formatPaise, sumPaise } from "@/lib/money";
import { ApiClientError } from "@/lib/services/api-client";
import {
  createBillForTicket,
  fetchBillById,
  fetchBills,
  fetchPaymentsForBill,
  submitBillSplit,
  submitPayment,
} from "@/lib/services/billing-service";
import type { Bill, SplitBillRequest, SubmitPaymentInput } from "@/types/billing";

function BillingPageContent() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [selectedBillId, setSelectedBillId] = useQueryState(
    "billId",
    parseAsString.withDefault("")
  );
  const [ticketIdParam] = useQueryState(
    "ticketId",
    parseAsString.withDefault("")
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isApplyingSplit, setIsApplyingSplit] = useState(false);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [isGeneratingBill, setIsGeneratingBill] = useState(false);
  const [splitError, setSplitError] = useState<string | null>(null);

  const loadBills = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const loaded = await fetchBills();
      setBills(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load bills.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchBills()
      .then((loaded) => {
        if (active) {
          setBills(loaded);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load bills.");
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
  }, []);

  const selectedBill = useMemo(() => {
    if (selectedBillId) {
      const byId = bills.find((bill) => bill.id === selectedBillId);
      if (byId) return byId;
    }
    if (ticketIdParam) {
      const byTicket = bills.find((bill) => bill.ticketId === ticketIdParam);
      if (byTicket) return byTicket;
    }
    return bills[0] ?? null;
  }, [bills, selectedBillId, ticketIdParam]);

  const missingTicketBill = Boolean(
    ticketIdParam && !bills.some((bill) => bill.ticketId === ticketIdParam)
  );

  const selectedBillKey = selectedBill?.id ?? "";
  useEffect(() => {
    if (!selectedBillKey) return;
    let active = true;
    fetchPaymentsForBill(selectedBillKey)
      .then((payments) => {
        if (!active) return;
        setBills((prev) =>
          prev.map((bill) =>
            bill.id === selectedBillKey ? { ...bill, payments } : bill
          )
        );
      })
      .catch(() => {
        // Payment history is supplemental; ignore transient errors here.
      });
    return () => {
      active = false;
    };
  }, [selectedBillKey]);

  const totalOutstandingPaise = useMemo(
    () => sumPaise(bills.map((bill) => bill.remainingPaise)),
    [bills]
  );

  const openChecksCount = useMemo(
    () => bills.filter((bill) => bill.status !== "paid").length,
    [bills]
  );

  const replaceBillInList = (
    updated: Bill,
    extraPayment?: Bill["payments"][number]
  ) => {
    setBills((prev) =>
      prev.map((existing) => {
        if (existing.id !== updated.id) return existing;
        const payments = extraPayment
          ? [extraPayment, ...existing.payments.filter((p) => p.id !== extraPayment.id)]
          : updated.payments.length > 0
            ? updated.payments
            : existing.payments;
        const updatedIsFallback =
          !updated.tableNumber ||
          updated.tableNumber === "?" ||
          (Boolean(updated.tableId || existing.tableId) &&
            updated.tableNumber === (updated.tableId || existing.tableId).slice(-4).toUpperCase());
        return {
          ...updated,
          items: updated.items.length > 0 ? updated.items : existing.items,
          tableId: updated.tableId || existing.tableId,
          tableNumber: updatedIsFallback ? existing.tableNumber : updated.tableNumber,
          payments,
        };
      })
    );
  };

  const handleGenerateBillForTicket = async () => {
    if (!ticketIdParam) return;
    setSplitError(null);
    setIsGeneratingBill(true);
    try {
      const created = await createBillForTicket(ticketIdParam);
      const refreshed = await fetchBills();
      setBills(refreshed);
      void setSelectedBillId(created.id);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === "BILL_ALREADY_EXISTS") {
        await loadBills();
      } else {
        setSplitError(
          err instanceof Error ? err.message : "Could not generate bill for ticket."
        );
      }
    } finally {
      setIsGeneratingBill(false);
    }
  };

  const handleApplySplit = async (payload: SplitBillRequest) => {
    if (!selectedBill) {
      return;
    }
    setSplitError(null);
    setIsApplyingSplit(true);
    try {
      const updated = await submitBillSplit(selectedBill.id, payload);
      replaceBillInList(updated);
    } catch (err) {
      setSplitError(
        err instanceof Error ? err.message : "Failed to apply split allocation."
      );
    } finally {
      setIsApplyingSplit(false);
    }
  };

  const handleSubmitPayment = async (payload: SubmitPaymentInput) => {
    if (!selectedBill) {
      return;
    }
    setIsSubmittingPayment(true);
    try {
      const result = await submitPayment(selectedBill.id, payload);
      if (result.bill) {
        replaceBillInList(result.bill, result.payment);
      } else {
        const refreshed = await fetchBillById(selectedBill.id);
        replaceBillInList(refreshed, result.payment);
      }
    } finally {
      setIsSubmittingPayment(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#f0ede8] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141413]">
            Billing & Split Checkout
          </h1>
          <p className="mt-1 text-sm text-[#5c5955]">
            {bills.length > 0 ? (
              <>
                <span className="font-semibold text-[#141413]">
                  {openChecksCount} open check{openChecksCount === 1 ? "" : "s"}
                </span>{" "}
                · Outstanding balance{" "}
                <span className="font-mono font-semibold text-[#141413]">
                  {formatPaise(totalOutstandingPaise)}
                </span>
              </>
            ) : (
              "Generated table checks appear here when orders are ready to settle."
            )}
          </p>
        </div>
        <Button variant="secondary" onClick={() => void loadBills()}>
          Refresh Bills
        </Button>
      </header>

      {isLoading ? (
        <LoadingState label="Loading bills..." cardCount={2} />
      ) : error ? (
        <ErrorState
          title="Could not load billing records"
          message={error}
          onRetry={loadBills}
        />
      ) : bills.length === 0 ? (
        <EmptyState
          title="No bills available"
          description={
            missingTicketBill
              ? `Ticket #${ticketIdParam.slice(-6).toUpperCase()} does not have a bill yet.`
              : "Generated table bills will appear here once an order ticket is ready for checkout."
          }
          actionLabel={missingTicketBill ? "Generate Bill for Ticket" : undefined}
          onAction={missingTicketBill ? () => void handleGenerateBillForTicket() : undefined}
        />
      ) : (
        <div className="space-y-6">
          {missingTicketBill ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <span>
                No bill exists yet for Ticket #{ticketIdParam.slice(-6).toUpperCase()}.
              </span>
              <Button
                variant="accent"
                size="sm"
                disabled={isGeneratingBill}
                onClick={() => void handleGenerateBillForTicket()}
              >
                {isGeneratingBill ? "Generating..." : "Generate Bill"}
              </Button>
            </div>
          ) : null}
          <section aria-label="Available bills">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-[#5c5955]">
                Checks ({bills.length})
              </h2>
            </div>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {bills.map((bill) => {
                const isSelected = bill.id === selectedBill?.id;
                return (
                  <li key={bill.id}>
                    <button
                      type="button"
                      onClick={() => {
                        void setSelectedBillId(bill.id);
                        setSplitError(null);
                      }}
                      aria-current={isSelected ? "true" : undefined}
                      className={`flex min-h-11 w-full flex-col gap-2 rounded-lg border p-3.5 text-left transition-colors ${
                        isSelected
                          ? "border-[#141413] bg-[#faf9f7] ring-1 ring-[#141413]"
                          : "border-[#e6e2dc] bg-white hover:border-[#cfc9c0]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#141413]">
                            Table {bill.tableNumber}
                          </span>
                          <span className="font-mono text-xs text-[#5c5955]">
                            #{bill.billNumber}
                          </span>
                        </div>
                        <BillStatusBadge status={bill.status} />
                      </div>
                      <div className="flex items-center justify-between text-xs text-[#5c5955]">
                        <span>
                          {bill.items.length} item{bill.items.length === 1 ? "" : "s"}
                        </span>
                        <span className="font-mono font-semibold tabular-nums text-[#141413]">
                          Due {formatPaise(bill.remainingPaise)}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {selectedBill ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-5">
                <BillDetails bill={selectedBill} />
                <PaymentSummary bill={selectedBill} />
              </div>

              <div className="space-y-6 lg:col-span-7">
                {splitError ? (
                  <div
                    role="alert"
                    className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                  >
                    {splitError}
                  </div>
                ) : null}

                <SplitPaymentForm
                  key={selectedBill.id}
                  bill={selectedBill}
                  isSubmitting={isApplyingSplit}
                  onApplySplit={handleApplySplit}
                />

                <PaymentForm
                  key={`pay-${selectedBill.id}`}
                  bill={selectedBill}
                  isSubmitting={isSubmittingPayment}
                  onSubmitPayment={handleSubmitPayment}
                />
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default function BillingPage() {
  return (
    <StaffShell>
      <Suspense fallback={<LoadingState label="Loading bills..." cardCount={2} />}>
        <BillingPageContent />
      </Suspense>
    </StaffShell>
  );
}
