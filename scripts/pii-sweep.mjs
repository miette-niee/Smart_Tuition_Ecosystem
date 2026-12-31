import { describeAccounts, probeAccounts, PROBE_PASSWORD } from "./lib/accounts.mjs";
import { sensitiveFieldsIn } from "./lib/pii.mjs";
import { launchBrowser } from "./lib/browser.mjs";
import { signedInCookie } from "./lib/mfa-login.mjs";
import { isLoginPath, NotSignedInError } from "./lib/session.mjs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const { accounts, prisma, source } = await probeAccounts(BASE);

describeAccounts(source, accounts);

const browser = await launchBrowser();

let swept = 0;
let findings = 0;

for (const { role, email, prefix, routes } of accounts) {
  let cookie;
  try {
    cookie = await signedInCookie(browser, BASE, email, PROBE_PASSWORD, prefix);
  } catch (error) {
    if (!(error instanceof NotSignedInError)) throw error;
    console.log(`\n${role}\n  FAIL sign-in — ${error.message}`);
    findings += routes.length;
    swept += routes.length;
    continue;
  }

  console.log(`\n${role} (${routes.length} routes)`);

  for (const route of routes) {
    swept++;
    const res = await fetch(BASE + route, { headers: { cookie: cookie() } });
    if (isLoginPath(new URL(res.url).pathname)) {
      findings++;
      console.log(`  FAIL ${route} — bounced to login, not checked`);
      continue;
    }

    const found = sensitiveFieldsIn(await res.text(), route);
    if (found.length === 0) continue;
    findings++;
    console.log(`  LEAK ${route}`);
    console.log(`         ${found.join(", ")}`);
  }
}

await browser.close();
await prisma.$disconnect();

console.log(
  `\n${swept} route/role pairs swept${findings ? ` — ${findings} with findings` : ", no sensitive fields served"}\n`,
);
process.exit(findings ? 1 : 0);
