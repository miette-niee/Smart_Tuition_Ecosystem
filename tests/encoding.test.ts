import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const MOJIBAKE = [
  "â€",
  "Â·",
  "Ã©",
  "�",
];

const ROOT = join(__dirname, "..");
const SKIP = new Set(["node_modules", ".next", ".git", "coverage", "dist"]);

function sourceFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) sourceFiles(path, found);
    else if (/\.(ts|tsx|mjs|css|md)$/.test(entry)) found.push(path);
  }
  return found;
}

describe("source encoding", () => {
  it("has no mis-decoded UTF-8 anywhere in the source tree", () => {
    const damaged: string[] = [];

    for (const path of sourceFiles(ROOT)) {
      if (path === __filename) continue;
      const text = readFileSync(path, "utf8");
      const hit = MOJIBAKE.find((sequence) => text.includes(sequence));
      if (hit) damaged.push(path.slice(ROOT.length + 1));
    }

    expect(damaged).toEqual([]);
  });
});
