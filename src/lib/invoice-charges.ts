export interface InvoiceChargeConfig {
  id: string;
  label: string;
  mode: "percent" | "fixed";
  value: number;
  direction: "add" | "deduct";
  enabled: boolean;
}

export function parseChargeAmountText(raw: string): { value: number; direction: "add" | "deduct" } {
  const trimmed = raw.trim();
  const direction = trimmed.startsWith("(") || trimmed.startsWith("-") ? "deduct" : "add";
  const magnitude = Number(trimmed.replace(/[^0-9.]/g, ""));
  return { value: Number.isFinite(magnitude) ? magnitude : 0, direction };
}

export function parseInvoiceCharges(raw: string | undefined): InvoiceChargeConfig[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

export interface ResolvedCharge {
  label: string;
  amount: number;
}

function sen(value: number): number {
  return Math.round(value * 100) / 100;
}

export function resolveCharges(subtotal: number, configs: InvoiceChargeConfig[]): ResolvedCharge[] {
  return configs
    .filter((charge) => charge.enabled)
    .map((charge) => {
      const magnitude = charge.mode === "percent" ? (subtotal * charge.value) / 100 : charge.value;
      return { label: charge.label, amount: sen(charge.direction === "deduct" ? -magnitude : magnitude) };
    });
}

export function sumCharges(charges: ResolvedCharge[]): number {
  return sen(charges.reduce((sum, charge) => sum + charge.amount, 0));
}

export function serviceTaxCharge(subtotal: number, ratePercent: number): ResolvedCharge | null {
  if (ratePercent <= 0) return null;
  return { label: `Service Tax (${ratePercent}%)`, amount: sen((subtotal * ratePercent) / 100) };
}
