import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");
const SKIP = new Set(["node_modules", ".next", ".git", "coverage", "dist"]);

function sourceFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) sourceFiles(path, found);
    else if (/\.tsx?$/.test(entry)) found.push(path);
  }
  return found;
}

describe('"use server" modules', () => {
  it("export only async functions", () => {
    const offenders: string[] = [];

    for (const path of sourceFiles(join(ROOT, "src")).concat(
      sourceFiles(join(ROOT, "src/app")),
    )) {
      const source = readFileSync(path, "utf8");
      if (!/^\s*["']use server["'];/.test(source)) continue;

      for (const line of source.split("\n")) {
        const match = line.match(/^export\s+(?!type\b|interface\b)(\w+)/);
        if (!match) continue;
        const keyword = match[1];

        if (keyword === "async") continue;
        if (keyword === "default" && /export\s+default\s+async/.test(line)) {
          continue;
        }

        offenders.push(
          `${path.slice(ROOT.length + 1)} — ${line.trim().slice(0, 60)}`,
        );
      }
    }

    expect(offenders).toEqual([]);
  });
});

describe("client-boundary helpers", () => {
  it("keeps the shared tab helpers out of the client boundary", () => {
    const source = readFileSync(
      join(process.cwd(), "src/components/ui/tab-parts.tsx"),
      "utf8",
    );
    expect(source.trimStart().startsWith('"use client"')).toBe(false);
  });

  it("is imported by server-rendered tab bars", () => {
    for (const file of [
      "src/app/(admin)/admin/content/page.tsx",
      "src/app/(student)/student/classes/[courseOfferingId]/page.tsx",
    ]) {
      const source = readFileSync(join(process.cwd(), file), "utf8");
      expect(source, file).toContain("@/components/ui/tab-parts");
      expect(source.trimStart().startsWith('"use client"'), file).toBe(false);
    }
  });
});
