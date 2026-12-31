import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "src");
const SKIP = new Set(["node_modules", ".next", ".git"]);

function sourceFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) sourceFiles(path, found);
    else if (entry.endsWith(".tsx")) found.push(path);
  }
  return found;
}

function stepBlocks(source: string) {
  const blocks: { id: string; text: string }[] = [];
  const opener = /(?:const\s+\w+\s*:\s*FormStep\s*=\s*|return\s*)\{\s*\n\s*id:\s*"([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = opener.exec(source))) {
    let depth = 0;
    let index = source.indexOf("{", match.index);
    for (; index < source.length; index++) {
      if (source[index] === "{") depth++;
      else if (source[index] === "}" && --depth === 0) break;
    }
    blocks.push({ id: match[1], text: source.slice(match.index, index + 1) });
  }
  return blocks;
}

function declaredRequiredFields(block: string): Set<string> {
  const names = new Set<string>();
  if (!block.includes("requiredFields:")) return names;
  const spec = block.slice(block.indexOf("requiredFields:"), block.indexOf("render:"));
  for (const key of spec.matchAll(/[{,\s]([A-Za-z_]\w*):/g)) names.add(key[1]);
  return names;
}

function requiredControlNames(block: string): string[] {
  const names: string[] = [];
  const control = /<(Input|Select|Textarea|DatePicker)\b/g;
  let match: RegExpExecArray | null;
  while ((match = control.exec(block))) {
    const chunk = block.slice(match.index, block.indexOf("/>", match.index) + 2);
    if (!/\brequired\b/.test(chunk)) continue;
    const name = chunk.match(/\sname="([^"]+)"/);
    if (name) names.push(name[1]);
  }
  return names;
}

describe("StepForm progression UI", () => {
  it("can flag every required field, so no step hides a Needs attention state", () => {
    const offenders: string[] = [];

    for (const path of sourceFiles(ROOT)) {
      const source = readFileSync(path, "utf8");
      if (!source.includes('from "@/components/feature/StepForm"')) continue;

      for (const block of stepBlocks(source)) {
        const declared = declaredRequiredFields(block.text);
        for (const name of requiredControlNames(block.text)) {
          if (!declared.has(name)) {
            offenders.push(`${path.slice(ROOT.length)} [${block.id}] ${name}`);
          }
        }
      }
    }

    expect(offenders).toEqual([]);
  });

  it("renders the label for any broken step, with no opt-out", () => {
    const stepForm = readFileSync(join(ROOT, "components/feature/StepForm.tsx"), "utf8");

    expect(stepForm).toContain("Needs attention");
    expect(stepForm).not.toContain("hideStepAttentionLabel");
  });
});
