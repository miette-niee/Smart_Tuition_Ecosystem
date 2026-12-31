import { formatMoney } from "@/lib/format";

export interface InvoiceLineData {
  id: string;
  description: string;
  lineTotal: number;
}

export function InvoiceBreakdown({
  lines,
  discountAmount,
  taxRate,
  taxAmount,
  total,
  lateFee,
}: {
  lines: InvoiceLineData[];
  discountAmount: number;
  taxRate: number;
  taxAmount: number;
  total: number;
  lateFee?: { days: number; amount: number };
}) {
  if (lines.length === 0) return null;

  const grandTotal = total + (lateFee?.amount ?? 0);

  return (
    <dl className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4 text-sm">
      {lines.map((line) => (
        <div key={line.id} className="flex justify-between gap-3">
          <dt className="text-secondary">{line.description}</dt>
          <dd className="text-primary tabular-nums">
            {formatMoney(line.lineTotal)}
          </dd>
        </div>
      ))}

      {discountAmount > 0 && (
        <div className="flex justify-between gap-3 border-t border-border pt-2">
          <dt className="text-secondary">Discount</dt>
          <dd className="text-success tabular-nums">
            −{formatMoney(discountAmount)}
          </dd>
        </div>
      )}

      {taxAmount > 0 && (
        <div className="flex justify-between gap-3">
          <dt className="text-secondary">Service tax ({taxRate}%)</dt>
          <dd className="text-primary tabular-nums">{formatMoney(taxAmount)}</dd>
        </div>
      )}

      <div className="flex justify-between gap-3 border-t border-border pt-2">
        <dt className="font-medium text-primary">Total</dt>
        <dd className="font-bold text-primary tabular-nums">
          {formatMoney(total)}
        </dd>
      </div>

      {lateFee && lateFee.amount > 0 && (
        <>
          <div className="flex justify-between gap-3 border-t border-border pt-2">
            <dt className="text-error">
              Late fee ({lateFee.days} day{lateFee.days === 1 ? "" : "s"}{" "}
              overdue)
            </dt>
            <dd className="text-error tabular-nums">
              {formatMoney(lateFee.amount)}
            </dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-border pt-2">
            <dt className="font-medium text-primary">Total owing now</dt>
            <dd className="font-bold text-error tabular-nums">
              {formatMoney(grandTotal)}
            </dd>
          </div>
        </>
      )}
    </dl>
  );
}
