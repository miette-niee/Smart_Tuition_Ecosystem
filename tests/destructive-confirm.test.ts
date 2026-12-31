import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..");
const SKIP = new Set(["node_modules", ".next", ".git", "coverage", "dist"]);

function tsxFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) tsxFiles(path, found);
    else if (entry.endsWith(".tsx")) found.push(path);
  }
  return found;
}

function actionButtons(source: string): string[] {
  const found: string[] = [];
  let from = 0;
  for (;;) {
    const start = source.indexOf("<ActionButton", from);
    if (start === -1) break;
    const end = source.indexOf("/>", start);
    if (end === -1) break;
    found.push(source.slice(start, end + 2));
    from = end + 2;
  }
  return found;
}

describe("destructive actions", () => {
  it("every danger-variant ActionButton asks for confirmation", () => {
    const missing: string[] = [];

    for (const path of tsxFiles(join(ROOT, "src/app")).concat(
      tsxFiles(join(ROOT, "src/components")),
    )) {
      const source = readFileSync(path, "utf8");
      for (const element of actionButtons(source)) {
        if (!element.includes('variant="danger"')) continue;
        if (element.includes("confirm=")) continue;

        const label = element.match(/label="([^"]+)"/)?.[1] ?? "unlabelled";
        missing.push(`${path.slice(ROOT.length + 1)} — "${label}"`);
      }
    }

    expect(missing).toEqual([]);
  });
});
