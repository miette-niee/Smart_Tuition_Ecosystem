import type {
  AttendanceStatus,
  InvoiceStatus,
  RequestStatus,
  SessionStatus,
  UserStatus,
} from "@prisma/client";
import type { BadgeTone } from "@/components/ui/Badge";
import { toDateKey } from "@/lib/dateTime";

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export const DAY_OPTIONS = DAY_NAMES.map((name, index) => ({
  value: String(index),
  label: name,
}));

export function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function timeToMinutes(time: string): number {
  const [hours, mins] = time.split(":").map(Number);
  return hours * 60 + (mins || 0);
}

export function formatTime(minutes: number): string {
  const h24 = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const period = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, "0")}${period}`;
}

export function formatTimeRange(start: number, end: number): string {
  return `${formatTime(start)}–${formatTime(end)}`;
}

export function formatAddress(address: {
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postcode: string | null;
}): string | null {
  const cityLine = [address.postcode, address.city].filter(Boolean).join(" ");
  const parts = [
    address.addressLine1,
    address.addressLine2,
    cityLine || null,
    address.state,
  ].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(", ") : null;
}

export function formatDate(date: Date | string): string {
  const value = new Date(date);
  return `${value.getUTCDate()}/${value.getUTCMonth() + 1}/${value.getUTCFullYear()}`;
}

export function dueDateLabel(dueDate: Date | string | null, today: Date): string {
  if (!dueDate) return "No due date";
  const value = new Date(dueDate);
  const dueDay = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const diffDays = Math.round((dueDay - todayDay) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays > 0 && diffDays <= 3) return "Soon";
  return formatDateAutoYear(value);
}

export function dueDateTone(
  dueDate: Date | string | null,
  today: Date,
): "error" | "warning" | "neutral" {
  if (!dueDate) return "neutral";
  const value = new Date(dueDate);
  const dueDay = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const diffDays = Math.round((dueDay - todayDay) / 86_400_000);
  if (diffDays === 0) return "error";
  if (diffDays > 0 && diffDays <= 3) return "warning";
  return "neutral";
}

export function homeworkDueLabel(dueDate: Date | string, today: Date): string {
  const value = new Date(dueDate);
  const dueDay = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const diffDays = Math.round((dueDay - todayDay) / 86_400_000);
  if (diffDays === 0) return "Due Today";
  if (diffDays < 0) return `${-diffDays} day${-diffDays === 1 ? "" : "s"} overdue`;
  if (diffDays <= 7) return "Due Soon";
  return formatDateAutoYear(value);
}

export function submissionStatusLabel(
  dueDate: Date | string | null,
  submitted: boolean,
  graded: boolean,
  today: Date,
): string {
  if (graded) return "Graded";
  if (submitted) return "Submitted";
  if (!dueDate) return "Not submitted";
  const value = new Date(dueDate);
  const dueDay = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const diffDays = Math.round((dueDay - todayDay) / 86_400_000);
  if (diffDays < 0) return "Missed";
  if (diffDays === 0) return "Due Today";
  if (diffDays <= 7) return "Soon";
  return formatDateAutoYear(value);
}

export function submissionStatusTone(
  dueDate: Date | string | null,
  submitted: boolean,
  graded: boolean,
  today: Date,
): "success" | "neutral" | "warning" | "error" {
  if (graded) return "success";
  if (submitted) return "neutral";
  if (!dueDate) return "neutral";
  const value = new Date(dueDate);
  const dueDay = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const diffDays = Math.round((dueDay - todayDay) / 86_400_000);
  if (diffDays <= 0) return "error";
  if (diffDays <= 7) return "warning";
  return "neutral";
}

export function homeworkDueTone(
  dueDate: Date | string,
  today: Date,
): "error" | "warning" | "neutral" {
  const value = new Date(dueDate);
  const dueDay = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const diffDays = Math.round((dueDay - todayDay) / 86_400_000);
  if (diffDays <= 0) return "error";
  if (diffDays <= 7) return "warning";
  return "neutral";
}

export function classworkDueTone(
  dueDate: Date | string | null,
  today: Date,
): "error" | "warning" | "neutral" {
  if (!dueDate) return "neutral";
  const value = new Date(dueDate);
  const dueDay = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const diffDays = Math.round((dueDay - todayDay) / 86_400_000);
  if (diffDays === 0 || diffDays === -1) return "error";
  if (diffDays === 1) return "warning";
  if (diffDays > 1 && diffDays <= 3) return "warning";
  return "neutral";
}

export function classworkDueLabel(dueDate: Date | string | null, today: Date): string {
  if (!dueDate) return "No due date";
  const value = new Date(dueDate);
  const dueDay = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const diffDays = Math.round((dueDay - todayDay) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays === -1) return "Yesterday";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays > 1 && diffDays <= 3) return "Soon";
  return formatDateAutoYear(value);
}

export function isLateSubmission(
  submittedAt: Date | string,
  dueDate: Date | string,
): boolean {
  const due = new Date(dueDate);
  const endOfDueDay = Date.UTC(
    due.getUTCFullYear(),
    due.getUTCMonth(),
    due.getUTCDate() + 1,
  );
  return new Date(submittedAt).getTime() >= endOfDueDay;
}

export function isClassworkArchived(
  dueDate: Date | string | null,
  closesAt: Date | string | null,
  now: Date = new Date(),
): boolean {
  if (closesAt) return new Date(closesAt).getTime() <= now.getTime();
  if (!dueDate) return false;
  const value = new Date(dueDate);
  const dueDay = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const todayDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return dueDay < todayDay;
}

export function submissionTone(
  submitted: number,
  total: number,
): "success" | "warning" | "error" | "neutral" {
  if (total === 0) return "neutral";
  const ratio = submitted / total;
  if (ratio < 0.5) return "error";
  if (ratio === 0.5) return "warning";
  return "success";
}

export function formatDateAutoYear(date: Date | string): string {
  const value = new Date(date);
  const currentYear = new Date().getUTCFullYear();
  return value.getUTCFullYear() === currentYear
    ? `${value.getUTCDate()}/${value.getUTCMonth() + 1}`
    : formatDate(value);
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function monthLabel(period: string): string {
  const [year, month] = period.split("-").map(Number);
  const name = MONTHS[month - 1];
  return name ? `${name} ${year}` : period;
}

export function monthNameLabel(period: string): string {
  const [, month] = period.split("-").map(Number);
  return MONTHS[month - 1] ?? period;
}

export const formatDateNumeric = formatDate;

export function formatDateShort(date: Date | string): string {
  const value = new Date(date);
  return `${value.getUTCDate()}/${value.getUTCMonth() + 1}`;
}

export function formatDateMonth(date: Date | string): string {
  const value = new Date(date);
  return `${value.getUTCDate()} ${MONTHS[value.getUTCMonth()]}`;
}

export function formatDateLong(date: Date | string): string {
  const value = new Date(date);
  return `${value.getUTCDate()} ${MONTHS[value.getUTCMonth()]} ${value.getUTCFullYear()}`;
}

export function formatRelativeDay(date: Date | string, today: Date): string {
  const value = new Date(date);
  if (value.getTime() === today.getTime()) return "Today";
  return `${DAY_NAMES[value.getUTCDay()]}, ${formatDateMonth(value)}`;
}

export function formatTime12h(date: Date | string): string {
  const value = new Date(date);
  return formatTime(value.getHours() * 60 + value.getMinutes());
}

export function formatDateTime(date: Date | string): string {
  const value = new Date(date);
  return `${formatDateShort(value)} ${formatTime12h(value)}`;
}

export function relativeDateLabel(date: Date | string): string {
  const value = new Date(date);
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayDiff = Math.round(
    (startOfDay(new Date()).getTime() - startOfDay(value).getTime()) / 86_400_000,
  );
  if (dayDiff <= 0) return "Today";
  if (dayDiff === 1) return "Yesterday";
  return formatDateShort(value);
}

export function relativeDateTimeLabel(date: Date | string): string {
  return `${relativeDateLabel(date)} ${formatTime12h(date)}`;
}

const SHORT_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function chatDayDividerLabel(date: Date | string): string {
  const value = new Date(date);
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dayDiff = Math.round(
    (startOfDay(now).getTime() - startOfDay(value).getTime()) / 86_400_000,
  );
  if (dayDiff === 0) return "Today";
  if (dayDiff === 1) return "Yesterday";
  const base = `${value.getDate()} ${SHORT_MONTHS[value.getMonth()]}`;
  return value.getFullYear() === now.getFullYear() ? base : `${base} ${value.getFullYear()}`;
}

export function relativeTime(date: Date | string): string {
  const diffMs = Date.now() - new Date(date).getTime();
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export function formatNumber(value: unknown): string {
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";
  return number.toLocaleString("en-GB", { maximumFractionDigits: 2 });
}

export function formatMoney(amount: unknown): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return "RM 0.00";
  return `RM ${value.toLocaleString("en-GB", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function toDateInputValue(date: Date | string): string {
  return toDateKey(new Date(date));
}

export function parseOptionalDateTime(value: FormDataEntryValue | null): Date | null {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function toDatetimeLocalValue(date: Date | null): string {
  if (!date) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function courseOfferingDisplayName(
  name: string | null | undefined,
  subjectName: string,
): string {
  return name?.trim() || subjectName;
}

const TITLE_CASE_MINOR_WORDS = new Set([
  "a", "an", "and", "as", "at", "but", "by", "for", "from", "in", "into",
  "nor", "of", "on", "or", "per", "the", "to", "via", "vs", "with",
]);
const LEADING_LOWERCASE = /^([("'“‘]*)(\p{Ll})/u;
const PHRASE_BREAK = /[:—–]$/;

function isMinorWord(word: string): boolean {
  return TITLE_CASE_MINOR_WORDS.has(word.toLowerCase()) && word !== word.toUpperCase();
}

export function titleCase(value: string): string {
  const words = value.split(" ");
  const lastIndex = words.length - 1;
  return words
    .map((word, index) => {
      const startsPhrase = index === 0 || PHRASE_BREAK.test(words[index - 1]);
      if (!startsPhrase && index !== lastIndex && isMinorWord(word)) return word.toLowerCase();
      return word.replace(LEADING_LOWERCASE, (_, lead: string, letter: string) => lead + letter.toUpperCase());
    })
    .join(" ");
}

export function humanise(value: string): string {
  return value.charAt(0) + value.slice(1).toLowerCase().replace(/_/g, " ");
}

export function buildApplicationLog({
  typeLabel,
  status,
  appliedOn,
  reviewedOn,
  reviewerName,
}: {
  typeLabel: string;
  status: "PENDING" | "APPROVED" | "REJECTED";
  appliedOn: Date;
  reviewedOn: Date | null;
  reviewerName: string | null;
}): string[] {
  const stamp = (date: Date) => `${formatDate(date)} ${formatTime12h(date)}`;
  const log = [
    `[${stamp(appliedOn)}] ${typeLabel} applied`,
    `[${stamp(appliedOn)}] ${typeLabel} under review`,
  ];
  if (reviewedOn) {
    log.push(`[${stamp(reviewedOn)}] ${typeLabel} reviewed by ${reviewerName ?? "an admin"}`);
    log.push(`[${stamp(reviewedOn)}] ${typeLabel} ${status === "REJECTED" ? "rejected" : "approved"}`);
  }
  return log;
}

export const attendanceTone: Record<AttendanceStatus, BadgeTone> = {
  PRESENT: "success",
  ABSENT: "error",
  LATE: "warning",
  EXCUSED: "neutral",
};

export const attendanceStatusLabel: Record<AttendanceStatus, string> = {
  PRESENT: "Present",
  ABSENT: "Absent",
  LATE: "Late",
  EXCUSED: "Leave",
};

export const invoiceTone: Record<InvoiceStatus, BadgeTone> = {
  PAID: "success",
  PARTIAL: "warning",
  UNPAID: "warning",
  OVERDUE: "error",
  CANCELLED: "neutral",
};

export function invoiceDueTone(
  dueDate: Date | string,
  status: InvoiceStatus,
  today: Date,
): "error" | "warning" | "neutral" {
  if (status === "PAID" || status === "CANCELLED") return "neutral";
  const value = new Date(dueDate);
  const dueDay = Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
  const todayDay = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const diffDays = Math.round((dueDay - todayDay) / 86_400_000);
  if (diffDays <= 0) return "error";
  if (diffDays <= 3) return "warning";
  return "neutral";
}

export const requestTone: Record<RequestStatus, BadgeTone> = {
  APPROVED: "success",
  PENDING: "warning",
  REJECTED: "error",
};

export const sessionTone: Record<SessionStatus, BadgeTone> = {
  SCHEDULED: "neutral",
  COMPLETED: "success",
  CANCELLED: "error",
};

export const userStatusTone: Record<UserStatus, BadgeTone> = {
  ACTIVE: "success",
  PENDING: "warning",
  SUSPENDED: "error",
};
