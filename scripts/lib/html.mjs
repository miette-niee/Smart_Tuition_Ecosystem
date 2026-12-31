import { parse } from "node-html-parser";

export function pageSummary(html) {
  const root = parse(html);
  const heading = root.querySelector("h1")?.text.trim() || "no <h1>";
  const body = (root.querySelector("body")?.text ?? "").replace(/\s+/g, " ").trim();
  return `h1 "${heading}" — ${body.slice(0, 140)}`;
}
