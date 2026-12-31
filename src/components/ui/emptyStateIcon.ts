import {
  Award,
  BookOpen,
  Bus,
  CalendarOff,
  CalendarX,
  DoorOpen,
  Flag,
  Inbox,
  ListChecks,
  Megaphone,
  MessageSquare,
  NotebookPen,
  Radio,
  ReceiptText,
  SearchX,
  ShieldCheck,
  TreePalm,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

const ICON_RULES: [RegExp, LucideIcon][] = [
  [/\b(match|matches|search|filter)\b/, SearchX],
  [/\b(payroll|salary|salaries)\b/, Wallet],
  [/\b(invoices?|bill|billed|fees?|owing|outstanding|claims?|payments?|due)\b/, ReceiptText],
  [/\b(quiz|quizzes|scored|graded)\b/, ListChecks],
  [/\b(homework|classwork|grade|answer)\b/, NotebookPen],
  [/\bresults?\b/, Award],
  [/\b(attendance|marked|mark)\b/, UserCheck],
  [/\b(mc|leave|away|cover|gaps?)\b/, CalendarOff],
  [/\bholidays?\b/, TreePalm],
  [/\b(transport|routes?)\b/, Bus],
  [/\b(class|classes|sessions?|timetable|scheduled?|slot|upcoming|week|reschedule|availability)\b/, CalendarX],
  [/\brooms?\b/, DoorOpen],
  [/\b(notices?|posted|published)\b/, Megaphone],
  [/\b(messages?|conversations?|queries)\b/, MessageSquare],
  [/\berrors?\b/, ShieldCheck],
  [/\b(reported|flagged)\b/, Flag],
  [/\b(students?|children|nobody|enrolled|enrolments?|tutors?|drivers?|famil(y|ies)|joined|booked|group)\b/, Users],
  [/\b(subjects?|programmes?|standard)\b/, BookOpen],
  [/\b(live|host)\b/, Radio],
];

export function emptyStateIcon(title: string, description = ""): LucideIcon {
  const text = `${title} ${description}`.toLowerCase();
  const titleMatch = ICON_RULES.find(([pattern]) => pattern.test(title.toLowerCase()));
  const anyMatch = titleMatch ?? ICON_RULES.find(([pattern]) => pattern.test(text));
  return anyMatch?.[1] ?? Inbox;
}
