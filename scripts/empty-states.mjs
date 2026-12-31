import { parse } from "node-html-parser";
import { describeAccounts, probeAccounts, PROBE_PASSWORD } from "./lib/accounts.mjs";
import { launchBrowser } from "./lib/browser.mjs";
import { signedInCookie } from "./lib/mfa-login.mjs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const EMPTY_STATE = "div.sm\\:items-center.sm\\:text-center";

const { accounts, prisma, source } = await probeAccounts(BASE);
describeAccounts(source, accounts);

let total = 0;

const browser = await launchBrowser();

for (const config of accounts) {
  const { role } = config;
  const cookie = await signedInCookie(browser, BASE, config.email, PROBE_PASSWORD, config.routes[0]);
  console.log(`\n${role} (${config.email})`);

  for (const route of config.routes) {
    const html = await (
      await fetch(BASE + route, { headers: { cookie: cookie() } })
    ).text();

    const titles = parse(html)
      .querySelectorAll(EMPTY_STATE)
      .map((node) => node.querySelector("p")?.text.trim())
      .filter(Boolean);

    if (titles.length === 0) continue;
    total += titles.length;
    console.log(`  ${route}`);
    for (const title of titles) console.log(`      · ${title}`);
  }
}

await browser.close();
await prisma.$disconnect();

console.log(
  total === 0
    ? "\nno empty states — every screen has data for its demo account\n"
    : `\n${total} empty state(s) — review each one above\n`,
);
