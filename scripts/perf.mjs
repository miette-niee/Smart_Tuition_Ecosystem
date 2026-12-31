import { probeAccounts, PROBE_PASSWORD } from "./lib/accounts.mjs";
import { launchBrowser } from "./lib/browser.mjs";
import { signedInCookie } from "./lib/mfa-login.mjs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const { accounts, prisma } = await probeAccounts(BASE);

const SLOW_MS = Number(process.env.SLOW_MS ?? 400);
const results = [];

const browser = await launchBrowser();

for (const config of accounts) {
  const { role } = config;
  const cookie = await signedInCookie(browser, BASE, config.email, PROBE_PASSWORD, config.routes[0]);
  for (const route of config.routes) {
    await fetch(BASE + route, { headers: { cookie: cookie() } }).then((r) => r.text());

    const started = performance.now();
    const res = await fetch(BASE + route, { headers: { cookie: cookie() } });
    const html = await res.text();
    const ms = Math.round(performance.now() - started);

    results.push({ role, route, ms, kb: Math.round(html.length / 1024) });
  }
}

await browser.close();
await prisma.$disconnect();

results.sort((a, b) => b.ms - a.ms);

console.log("route                      role      time    html");
console.log("─".repeat(56));
for (const row of results) {
  const flag = row.ms >= SLOW_MS ? " ← slow" : "";
  console.log(
    `${row.route.padEnd(26)} ${row.role.padEnd(9)} ${String(row.ms).padStart(5)}ms ${String(row.kb).padStart(5)}kb${flag}`,
  );
}

const slow = results.filter((row) => row.ms >= SLOW_MS);
const median = results.map((r) => r.ms).sort((a, b) => a - b)[
  Math.floor(results.length / 2)
];
console.log(
  `\n${results.length} routes · median ${median}ms · ${slow.length} over ${SLOW_MS}ms`,
);
