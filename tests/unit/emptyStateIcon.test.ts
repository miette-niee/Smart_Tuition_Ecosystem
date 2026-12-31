import { describe, expect, it } from "vitest";
import { Bus, CalendarOff, CalendarX, Inbox, ReceiptText, SearchX, Users } from "lucide-react";
import { emptyStateIcon } from "@/components/ui/emptyStateIcon";

describe("emptyStateIcon", () => {
  it("picks an icon from the title first", () => {
    expect(emptyStateIcon("No gaps to fill")).toBe(CalendarOff);
    expect(emptyStateIcon("No invoices yet")).toBe(ReceiptText);
    expect(emptyStateIcon("Nobody booked on this route")).toBe(Bus);
    expect(emptyStateIcon("No classes match those filters")).toBe(SearchX);
    expect(emptyStateIcon("No sessions this week")).toBe(CalendarX);
  });

  it("falls back to the description, then to an inbox", () => {
    expect(emptyStateIcon("Nothing here yet", "Students you enrol appear here.")).toBe(Users);
    expect(emptyStateIcon("Nothing to review", "New applications land here.")).toBe(Inbox);
  });
});
