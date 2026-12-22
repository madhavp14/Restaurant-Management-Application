import { BillStatusBadge } from "@/components/shared/OrderStatusBadge";
import { formatPaise } from "@/lib/money";
import type { Bill } from "@/types/billing";

export function PaymentSummary({ bill }: { bill: Bill }) {
  const isPaid = bill.remainingPaise <= 0 || bill.status === "paid";
  const settledPct =
    bill.totalPaise > 0
      ? Math.min(100, Math.round((bill.paidPaise / bill.totalPaise) * 100))
      : 0;

  return (
    <section
      aria-labelledby="payment-summary-heading"
      className="rounded-lg border border-[#e6e2dc] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#f0ede8] pb-3">
        <h2 id="payment-summary-heading" className="text-base font-semibold text-[#141413]">
          Payment Summary
        </h2>
        <BillStatusBadge status={bill.status} size="sm" />
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-[#5c5955]">
          <span>Settlement progress</span>
          <span className="font-mono font-medium tabular-nums text-[#141413]">
            {settledPct}% settled
          </span>
        </div>
        <div
          aria-hidden="true"
          className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#f0ede8]"
        >
          {settledPct > 0 ? (
            <div
              style={{ width: `${settledPct}%` }}
              className="h-full bg-green-700"
            />
          ) : null}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-1 divide-y divide-[#f0ede8] rounded-lg border border-[#e6e2dc] bg-[#faf9f7] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="px-3.5 py-3">
          <dt className="text-xs text-[#5c5955]">Total Bill</dt>
          <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-[#141413]">
            {formatPaise(bill.totalPaise)}
          </dd>
        </div>
        <div className="px-3.5 py-3">
          <dt className="text-xs text-[#5c5955]">Paid So Far</dt>
          <dd className="mt-1 font-mono text-base font-semibold tabular-nums text-green-800">
            {formatPaise(bill.paidPaise)}
          </dd>
        </div>
        <div className="px-3.5 py-3">
          <dt className="text-xs font-medium text-[#5c5955]">Remaining Balance</dt>
          <dd
            className={`mt-1 font-mono text-base font-semibold tabular-nums ${
              isPaid ? "text-green-800" : "text-[#c2410c]"
            }`}
          >
            {formatPaise(bill.remainingPaise)}
          </dd>
        </div>
      </dl>

      {bill.splits.length > 0 ? (
        <div className="mt-4 border-t border-[#f0ede8] pt-4">
          <h3 className="text-xs font-semibold text-[#5c5955]">Active Split Shares</h3>
          <ul className="mt-2 divide-y divide-[#f0ede8] text-sm">
            {bill.splits.map((split) => (
              <li
                key={split.id}
                className="flex items-center justify-between py-2 first:pt-0 last:pb-0"
              >
                <span className="font-medium text-[#141413]">{split.label}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold tabular-nums text-[#141413]">
                    {formatPaise(split.amountPaise)}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-xs font-semibold ${
                      split.paid
                        ? "bg-green-50 text-green-800"
                        : "bg-amber-50 text-amber-900"
                    }`}
                  >
                    {split.paid ? "Paid" : "Due"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {bill.payments.length > 0 ? (
        <div className="mt-4 border-t border-[#f0ede8] pt-4">
          <h3 className="text-xs font-semibold text-[#5c5955]">Recorded Payments</h3>
          <ul className="mt-2 divide-y divide-[#f0ede8] text-xs text-[#5c5955]">
            {bill.payments.map((payment) => (
              <li key={payment.id} className="flex justify-between gap-2 py-1.5">
                <span className="font-medium text-[#141413]">
                  {payment.method.toUpperCase()}
                  {payment.payerLabel ? ` · ${payment.payerLabel}` : ""}
                  {payment.reference ? ` (${payment.reference})` : ""}
                </span>
                <span className="font-mono font-semibold tabular-nums text-[#141413]">
                  {formatPaise(payment.amountPaise)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
