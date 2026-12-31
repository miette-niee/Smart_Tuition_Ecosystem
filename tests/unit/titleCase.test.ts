import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { titleCase } from "@/lib/format";

describe("titleCase", () => {
  it("capitalises every major word", () => {
    expect(titleCase("filter conversations")).toBe("Filter Conversations");
    expect(titleCase("Nothing to review")).toBe("Nothing to Review");
  });

  it("keeps minor words lowercase mid-title", () => {
    expect(titleCase("Leave Entitlement And Payroll")).toBe("Leave Entitlement and Payroll");
    expect(titleCase("set up your authenticator with an app")).toBe("Set Up Your Authenticator with an App");
  });

  it("capitalises minor words at the start, the end and after a colon", () => {
    expect(titleCase("the place to sign in to")).toBe("The Place to Sign in To");
    expect(titleCase("step one: the basics")).toBe("Step One: The Basics");
  });

  it("leaves acronyms, numbers and punctuation intact", () => {
    expect(titleCase("No MC applications yet")).toBe("No MC Applications Yet");
    expect(titleCase("No sessions in the next 4 weeks")).toBe("No Sessions in the Next 4 Weeks");
    expect(titleCase("reference (optional)")).toBe("Reference (Optional)");
    expect(titleCase("Nobody's away")).toBe("Nobody's Away");
  });
});

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return tsxFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

const HEADING_TITLES = [
  /<(CardHeader|EmptyState|PageHeader|Modal|ErrorState|FullPageStatus|InsightSection|LookupTable)\b[^>]*?\stitle="([^"]+)"/g,
  /(\s)emptyTitle="([^"]+)"/g,
];

describe("written headings", () => {
  it("use Title Case", () => {
    const offenders = tsxFiles("src").flatMap((file) =>
      HEADING_TITLES.flatMap((pattern) => [...readFileSync(file, "utf8").matchAll(pattern)])
        .map((match) => match[2])
        .filter((title) => titleCase(title) !== title)
        .map((title) => `${file}: ${title}`),
    );
    expect(offenders).toEqual([]);
  });
});
