import { readFile } from "node:fs/promises";

const MANIFEST = ".next/app-path-routes-manifest.json";

export async function appRoutes() {
  let raw;
  try {
    raw = await readFile(MANIFEST, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    throw new Error(
      `${MANIFEST} is missing. It is written by "next build", not by "next dev", ` +
        `so run "npm run build" (and serve that build) before this sweep.`,
    );
  }
  return [...new Set(Object.values(JSON.parse(raw)).filter((route) => typeof route === "string"))];
}

export function routesUnder(routes, prefix) {
  return routes.filter((route) => route === prefix || route.startsWith(`${prefix}/`));
}

export function pageRoutes(routes, { dynamic }) {
  return routes
    .filter((route) => !route.startsWith("/api") && route.includes("[") === dynamic)
    .sort();
}
