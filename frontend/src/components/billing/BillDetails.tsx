import { BillStatusBadge } from "@/components/shared/OrderStatusBadge";
import { formatPaise } from "@/lib/money";
import type { Bill } from "@/types/billing";

export function BillDetails({ bill }: { bill: Bill }) {
  return (
    <section
      aria-labelledby="bill-details-heading"
      className="overflow-hidden rounded-lg border border-[#e6e2dc] bg-white"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#f0ede8] bg-[#faf9f7] px-5 py-4">
        <div>
          <h2 id="bill-details-heading" className="text-base font-semibold text-[#141413]">
            Bill #{bill.billNumber}
          </h2>
          <p className="mt-0.5 text-xs text-[#5c5955]">
            Table {bill.tableNumber}
            {bill.ticketId ? ` · Ticket #${bill.ticketId.slice(-6).toUpperCase()}` : ""}
          </p>
        </div>
        <BillStatusBadge status={bill.status} size="md" />
      </div>

      <div className="px-5 py-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#e6e2dc] text-xs font-medium text-[#5c5955]">
                <th className="py-2 pr-3 font-medium">Item</th>
                <th className="px-2 py-2 text-right font-medium">Qty</th>
                <th className="px-2 py-2 text-right font-medium">Unit</th>
                <th className="py-2 pl-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f0ede8]">
              {bill.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 pr-3">
                    <span className="font-medium text-[#141413]">{item.nameSnapshot}</span>
                    {item.modifiers && item.modifiers.length > 0 ? (
                      <span className="mt-0.5 block text-xs text-[#5c5955]">
                        {item.modifiers.map((mod) => mod.name).join(", ")}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums text-[#5c5955]">
                    {item.quantity}
                  </td>
                  <td className="px-2 py-2.5 text-right font-mono tabular-nums text-[#5c5955]">
                    {formatPaise(item.unitPricePaise)}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono font-medium tabular-nums text-[#141413]">
                    {formatPaise(item.lineTotalPaise)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <dl className="mt-4 space-y-2 border-t border-dashed border-[#cfc9c0] pt-4 text-sm">
          <div className="flex justify-between text-[#5c5955]">
            <dt>Subtotal</dt>
            <dd className="font-mono tabular-nums text-[#141413]">
              {formatPaise(bill.subtotalPaise)}
            </dd>
          </div>
          {bill.taxPaise > 0 ? (
            <div className="flex justify-between text-[#5c5955]">
              <dt>Taxes</dt>
              <dd className="font-mono tabular-nums text-[#141413]">
                {formatPaise(bill.taxPaise)}
              </dd>
            </div>
          ) : null}
          {bill.serviceChargePaise > 0 ? (
            <div className="flex justify-between text-[#5c5955]">
              <dt>Service charge</dt>
              <dd className="font-mono tabular-nums text-[#141413]">
                {formatPaise(bill.serviceChargePaise)}
              </dd>
            </div>
          ) : null}
          {bill.discountPaise > 0 ? (
            <div className="flex justify-between text-green-800">
              <dt>Discount</dt>
              <dd className="font-mono tabular-nums">
                -{formatPaise(bill.discountPaise)}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="flex items-center justify-between bg-[#141413] px-5 py-3.5 text-white">
        <span className="text-sm font-medium text-[#d6d3cd]">Bill Total</span>
        <span className="font-mono text-xl font-semibold tabular-nums">
          {formatPaise(bill.totalPaise)}
        </span>
      </div>
    </section>
  );
}
