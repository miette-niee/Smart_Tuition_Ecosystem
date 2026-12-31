import { prisma } from "@/models/db/prisma";
import { SERVICE_TAX_KEY } from "@/services/billing/money";
import { parseInvoiceCharges, type InvoiceChargeConfig } from "@/lib/invoice-charges";

const MAINTENANCE_BANNER_KEYS = {
  active: "maintenance_banner_active",
  message: "maintenance_banner_message",
} as const;

const DEFAULT_MAINTENANCE_MESSAGE =
  "The system is currently under maintenance. Some features may be unavailable.";

export async function getMaintenanceBanner(): Promise<{ message: string } | null> {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: Object.values(MAINTENANCE_BANNER_KEYS) } },
  });
  const byKey = new Map(rows.map((row) => [row.key, row.value]));

  if (byKey.get(MAINTENANCE_BANNER_KEYS.active) !== "true") return null;

  const message = byKey.get(MAINTENANCE_BANNER_KEYS.message)?.trim();
  return { message: message || DEFAULT_MAINTENANCE_MESSAGE };
}

const CENTRE_LOCATION_KEYS = ["center_waze_link", "center_lat", "center_lng"];

function isHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export async function getCentreNavigationUrl(): Promise<string | null> {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: CENTRE_LOCATION_KEYS } },
  });
  const byKey = new Map(rows.map((row) => [row.key, row.value]));

  const wazeLink = byKey.get("center_waze_link")?.trim();
  if (wazeLink && isHttpUrl(wazeLink)) return wazeLink;

  const lat = byKey.get("center_lat")?.trim();
  const lng = byKey.get("center_lng")?.trim();
  if (lat && lng) return `https://waze.com/ul?ll=${lat},${lng}&navigate=yes`;

  return null;
}

export async function getServiceTaxRate(): Promise<number> {
  const row = await prisma.systemSetting.findUnique({
    where: { key: SERVICE_TAX_KEY },
    select: { value: true },
  });

  const parsed = Number(row?.value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.min(100, parsed));
}

export async function getLeaveDaysWarningThreshold(): Promise<number> {
  const row = await prisma.systemSetting.findUnique({
    where: { key: "leave_days_warning_threshold" },
    select: { value: true },
  });

  const parsed = Number(row?.value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 15;
  return Math.round(parsed);
}

export async function getLateFeePerDay(): Promise<number> {
  const row = await prisma.systemSetting.findUnique({
    where: { key: "late_fee_per_day" },
    select: { value: true },
  });

  const parsed = Number(row?.value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return parsed;
}

export async function getBankAccount(): Promise<string> {
  const row = await prisma.systemSetting.findUnique({
    where: { key: "bank_account" },
    select: { value: true },
  });

  return row?.value ?? "";
}

export async function getGlobalInvoiceCharges(): Promise<{ enabled: boolean; charges: InvoiceChargeConfig[] }> {
  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: ["invoice_charges_enabled", "invoice_charges"] } },
  });
  const byKey = Object.fromEntries(rows.map((row) => [row.key, row.value]));
  const enabled = byKey.invoice_charges_enabled === "true";
  return { enabled, charges: enabled ? parseInvoiceCharges(byKey.invoice_charges) : [] };
}

export async function getChronicLateThreshold(): Promise<number> {
  const row = await prisma.systemSetting.findUnique({
    where: { key: "chronic_late_threshold" },
    select: { value: true },
  });

  const parsed = Number(row?.value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 2;
  return Math.round(parsed);
}
