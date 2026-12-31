import { describe, expect, it } from "vitest";
import { Role } from "@prisma/client";
import {
  calendarActionHref,
  calendarDayActions,
} from "@/components/feature/calendarActions";
import { resolveDateParam } from "@/lib/dateParam";

describe("calendarDayActions", () => {
  it("offers leave and reschedule to students", () => {
    const keys = calendarDayActions(Role.STUDENT).map((action) => action.key);
    expect(keys).toEqual(["student-mc", "student-reschedule"]);
  });

  it("offers nothing to admins", () => {
    expect(calendarDayActions(Role.ADMIN)).toEqual([]);
    expect(calendarDayActions(Role.SYSTEM_ADMIN)).toEqual([]);
  });

  it("only carries the date to pages that read it", () => {
    for (const role of Object.values(Role)) {
      for (const action of calendarDayActions(role)) {
        const href = calendarActionHref(action, "2026-09-15");
        expect(href).toBe(
          action.carriesDate ? `${action.href}?date=2026-09-15` : action.href,
        );
      }
    }
  });
});

describe("resolveDateParam", () => {
  it("accepts an ISO date", () => {
    expect(resolveDateParam("2026-09-15")).toBe("2026-09-15");
  });

  it("rejects anything else", () => {
    for (const value of [undefined, "", "15/9/2026", "2026-13-40", "2026-09-15T10:00"]) {
      expect(resolveDateParam(value)).toBeUndefined();
    }
  });
});
