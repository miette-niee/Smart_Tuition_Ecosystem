import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export const NODE = process.execPath;

export function binOf(packageName: string): string {
  return require.resolve(`${packageName}/package.json`).replace(/package\.json$/, "") + binEntry(packageName);
}

function binEntry(packageName: string): string {
  const pkg = require(`${packageName}/package.json`) as { bin?: string | Record<string, string> };
  const bin = pkg.bin;
  if (typeof bin === "string") return bin.replace(/^\.\//, "");
  const entry = bin?.[packageName];
  if (!entry) throw new Error(`Package "${packageName}" declares no bin entry.`);
  return entry.replace(/^\.\//, "");
}
