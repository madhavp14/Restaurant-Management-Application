"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { formatPaise, parseRupeesToPaise } from "@/lib/money";
import {
  PAYMENT_METHODS,
  submitPaymentSchema,
  type Bill,
  type PaymentMethod,
  type SubmitPaymentInput,
} from "@/types/billing";

function formatPaiseAsInput(paise: number): string {
  const safe = Math.max(0, Math.trunc(paise));
  const rupees = Math.floor(safe / 100);
  const rem = safe % 100;
  return `${rupees}.${String(rem).padStart(2, "0")}`;
}

function MethodIcon({ method }: { method: PaymentMethod }) {
  if (method === "cash") {
    return (
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <rect x="2" y="4.5" width="14" height="9" rx="1.5" />
        <circle cx="9" cy="9" r="2" />
      </svg>
    );
  }
  if (method === "card") {
    return (
      <svg
        className="h-4 w-4 shrink-0"
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <rect x="2" y="4" width="14" height="10" rx="1.5" />
        <path d="M2 7.5H16" />
      </svg>
    );
  }
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      aria-hidden="true"
    >
      <rect x="5" y="2" width="8" height="14" rx="1.5" />
      <path d="M8 13H10" strokeLinecap="round" />
    </svg>
  );
}

export function PaymentForm({
  bill,
  isSubmitting = false,
  onSubmitPayment,
}: {
  bill: Bill;
  isSubmitting?: boolean;
  onSubmitPayment: (payload: SubmitPaymentInput) => Promise<void>;
}) {
  const unpaidSplits = bill.splits.filter((split) => !split.paid);
  const [selectedSplitId, setSelectedSplitId] = useState<string>(
    () => unpaidSplits[0]?.id ?? ""
  );
  const [customAmountRupees, setCustomAmountRupees] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("upi");
  const [reference, setReference] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const activeSplit =
    unpaidSplits.find((split) => split.id === selectedSplitId) ?? unpaidSplits[0];
  const defaultAmountPaise = activeSplit
    ? Math.min(activeSplit.amountPaise, bill.remainingPaise)
    : bill.remainingPaise;
  const amountRupees = customAmountRupees ?? formatPaiseAsInput(defaultAmountPaise);
  const isPaidInFull = bill.status === "paid" || bill.remainingPaise <= 0;

  const handleSelectSplit = (splitId: string) => {
    setSelectedSplitId(splitId);
    setErrorMessage(null);
    setSuccessMessage(null);
    if (!splitId) {
      setCustomAmountRupees(null);
      return;
    }
    const chosen = unpaidSplits.find((split) => split.id === splitId);
    if (chosen) {
      const capped = Math.min(chosen.amountPaise, bill.remainingPaise);
      setCustomAmountRupees(formatPaiseAsInput(capped));
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (isPaidInFull) {
      setErrorMessage("This bill is already paid in full.");
      return;
    }

    const amountPaise = parseRupeesToPaise(amountRupees);
    if (amountPaise === null || amountPaise <= 0) {
      setErrorMessage("Enter a valid positive rupee amount (up to 2 decimal places).");
      return;
    }

    if (amountPaise > bill.remainingPaise) {
      setErrorMessage(
        `Payment amount (${formatPaise(amountPaise)}) exceeds remaining balance (${formatPaise(bill.remainingPaise)}).`
      );
      return;
    }

    const chosenSplit = activeSplit;
    const payload: SubmitPaymentInput = {
      splitIndex: chosenSplit?.index ?? 0,
      amount: amountPaise,
      method,
      reference: reference.trim() || undefined,
    };

    const parsed = submitPaymentSchema.safeParse(payload);
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? "Check payment details.");
      return;
    }

    try {
      await onSubmitPayment(parsed.data);
      setSuccessMessage(
        `Sandbox ${method.toUpperCase()} payment of ${formatPaise(amountPaise)} recorded.`
      );
      setSelectedSplitId("");
      setCustomAmountRupees(null);
      setReference("");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Payment could not be recorded."
      );
    }
  };

  return (
    <section
      aria-labelledby="sandbox-payment-heading"
      className="rounded-lg border border-[#e6e2dc] bg-white p-5"
    >
      <div className="border-b border-[#f0ede8] pb-3">
        <h2 id="sandbox-payment-heading" className="text-base font-semibold text-[#141413]">
          Sandbox Payment Checkout
        </h2>
        <p className="mt-0.5 text-sm text-[#5c5955]">
          Record cash, card, or UPI tender up to{" "}
          <span className="font-mono font-semibold text-[#141413]">
            {formatPaise(bill.remainingPaise)}
          </span>
          .
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
        {unpaidSplits.length > 0 ? (
          <div>
            <label
              htmlFor="payment-split-select"
              className="block text-sm font-medium text-[#141413]"
            >
              Pay Split Share (optional)
            </label>
            <select
              id="payment-split-select"
              disabled={isPaidInFull}
              value={activeSplit?.id ?? ""}
              onChange={(event) => handleSelectSplit(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white py-2 pl-3 pr-10 text-sm font-medium text-[#141413]"
            >
              {unpaidSplits.map((split) => (
                <option key={split.id} value={split.id}>
                  {split.label} ({formatPaise(split.amountPaise)})
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div>
          <label
            htmlFor="payment-amount-input"
            className="block text-sm font-medium text-[#141413]"
          >
            Amount (₹)
          </label>
          <input
            id="payment-amount-input"
            type="text"
            inputMode="decimal"
            disabled={isPaidInFull}
            value={amountRupees}
            onChange={(event) => {
              setCustomAmountRupees(event.target.value);
              setErrorMessage(null);
            }}
            placeholder="0.00"
            className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3.5 py-2 font-mono text-lg font-semibold text-[#141413]"
          />
        </div>

        <fieldset disabled={isPaidInFull}>
          <legend className="block text-sm font-medium text-[#141413]">
            Payment Method
          </legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {PAYMENT_METHODS.map((option) => {
              const active = method === option;
              return (
                <label
                  key={option}
                  className={`flex min-h-11 items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold uppercase transition-colors ${
                    active
                      ? "border-[#141413] bg-[#141413] text-white"
                      : "border-[#cfc9c0] bg-[#faf9f7] text-[#141413] hover:bg-[#f0ede8]"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment-method"
                    value={option}
                    checked={active}
                    onChange={() => setMethod(option)}
                    className="sr-only"
                  />
                  <MethodIcon method={option} />
                  <span>{option}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label
            htmlFor="payment-reference-input"
            className="block text-sm font-medium text-[#141413]"
          >
            Sandbox Reference (optional)
          </label>
          <input
            id="payment-reference-input"
            type="text"
            disabled={isPaidInFull}
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            placeholder="e.g. TXN-SANDBOX-01"
            className="mt-1.5 min-h-11 w-full rounded-md border border-[#cfc9c0] bg-white px-3.5 py-2 text-sm text-[#141413] placeholder:text-[#5c5955]"
          />
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-medium text-red-800"
          >
            {errorMessage}
          </div>
        ) : null}

        {successMessage ? (
          <div
            role="status"
            aria-live="polite"
            className="rounded-md border border-green-200 bg-green-50 px-3 py-2.5 text-sm font-medium text-green-800"
          >
            {successMessage}
          </div>
        ) : null}

        <Button
          type="submit"
          variant="accent"
          size="lg"
          disabled={isPaidInFull || isSubmitting}
          className="w-full"
        >
          {isPaidInFull
            ? "Bill Paid"
            : isSubmitting
              ? "Processing Payment..."
              : "Record Sandbox Payment"}
        </Button>
      </form>
    </section>
  );
}
