import { roundMoney } from "@/lib/numbers";

interface InvoiceTotals {
  subtotal: number;
  discount: number;
  taxable: number;
  taxRate: number;
  taxAmount: number;
  total: number;
}

function toNumber(value: unknown): number {
  if (value === "" || value === null || value === undefined) return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function computeTotals(
  amount: unknown,
  discount: unknown,
  taxRate: unknown,
): InvoiceTotals {
  const subtotal = Math.max(0, toNumber(amount));
  const discountValue = Math.min(subtotal, Math.max(0, toNumber(discount)));
  const rate = Math.max(0, Math.min(100, toNumber(taxRate)));

  const taxable = roundMoney(subtotal - discountValue);
  const taxAmount = roundMoney((taxable * rate) / 100);

  return {
    subtotal: roundMoney(subtotal),
    discount: roundMoney(discountValue),
    taxable,
    taxRate: rate,
    taxAmount,
    total: roundMoney(taxable + taxAmount),
  };
}

export const SERVICE_TAX_KEY = "service_tax_rate";
