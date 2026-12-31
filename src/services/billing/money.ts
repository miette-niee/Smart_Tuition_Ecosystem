export interface InvoiceTotals {
  subtotal: number;
  discount: number;
  taxable: number;
  taxRate: number;
  taxAmount: number;
  total: number;
}

function sen(value: number): number {
  return Math.round(value * 100) / 100;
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

  const taxable = sen(subtotal - discountValue);
  const taxAmount = sen((taxable * rate) / 100);

  return {
    subtotal: sen(subtotal),
    discount: sen(discountValue),
    taxable,
    taxRate: rate,
    taxAmount,
    total: sen(taxable + taxAmount),
  };
}

export const SERVICE_TAX_KEY = "service_tax_rate";
