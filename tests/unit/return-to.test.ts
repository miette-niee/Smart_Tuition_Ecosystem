import { describe, expect, it } from "vitest";
import { safeReturnTo } from "@/services/actions/returnTo";

describe("safeReturnTo", () => {
  it("accepts an ordinary in-app path", () => {
    expect(safeReturnTo("/tutor/application/mc")).toBe("/tutor/application/mc");
    expect(safeReturnTo("/admin/fees?status=OVERDUE")).toBe("/admin/fees?status=OVERDUE");
  });

  it("rejects a protocol-relative URL that browsers send off-site", () => {
    expect(safeReturnTo("//evil.example")).toBeNull();
    expect(safeReturnTo("//evil.example/path")).toBeNull();
  });

  it("rejects a backslash path that some browsers resolve off-site", () => {
    expect(safeReturnTo("/\\evil.example")).toBeNull();
  });

  it("rejects an absolute URL", () => {
    expect(safeReturnTo("https://evil.example")).toBeNull();
    expect(safeReturnTo("javascript:alert(1)")).toBeNull();
  });

  it("rejects anything missing or empty", () => {
    expect(safeReturnTo(null)).toBeNull();
    expect(safeReturnTo("")).toBeNull();
    expect(safeReturnTo("tutor/mc")).toBeNull();
  });
});
