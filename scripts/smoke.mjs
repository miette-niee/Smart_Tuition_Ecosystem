import { describeAccounts, probeAccounts, PROBE_PASSWORD } from "./lib/accounts.mjs";
import { launchBrowser } from "./lib/browser.mjs";
import { pageSummary } from "./lib/html.mjs";
import { sensitiveFieldsIn } from "./lib/pii.mjs";
import { signedInCookie } from "./lib/mfa-login.mjs";
import { fetchSignedIn, NotSignedInError } from "./lib/session.mjs";

const BASE = process.argv[2] ?? "http://localhost:3100";

const { accounts, prisma, source } = await probeAccounts(BASE);
describeAccounts(source, accounts);

const browser = await launchBrowser();

let leaks = 0;
const renderedByRoute = new Map();
const rolesNotSignedIn = [];

const record = (route, ok) =>
  renderedByRoute.set(route, (renderedByRoute.get(route) ?? false) || ok);

for (const config of accounts) {
  const { role } = config;
  console.log(`\n${role} (${config.email}) — ${config.routes.length} routes`);
  let cookie;
  try {
    cookie = await signedInCookie(browser, BASE, config.email, PROBE_PASSWORD, config.routes[0]);
  } catch (error) {
    console.log(`  FAIL sign-in — ${error.message}`);
    rolesNotSignedIn.push(role);
    continue;
  }

  let sessionLost = null;

  for (const route of config.routes) {
    if (sessionLost) {
      record(route, false);
      console.log(`  FAIL ${route.padEnd(38)} not checked — ${sessionLost}`);
      continue;
    }

    let res, html, hasHeading, hasSkeleton, revealed, errored, leaked, ok;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        res = await fetchSignedIn(BASE, route, { headers: { cookie: cookie() } });
      } catch (error) {
        if (!(error instanceof NotSignedInError)) throw error;
        sessionLost = error.message;
        break;
      }
      html = await res.text();

      hasHeading = /<h1[^>]*>/.test(html);
      hasSkeleton = html.includes('aria-busy="true"');
      revealed = html.includes("$RC(");
      errored = html.includes("This page could not load") || html.includes("$RX(");

      leaked = sensitiveFieldsIn(html, route).length > 0;

      ok =
        res.status === 200 &&
        hasHeading &&
        !errored &&
        !leaked &&
        (!hasSkeleton || revealed);
      if (ok) break;
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
    }

    if (sessionLost) {
      record(route, false);
      console.log(`  FAIL ${route.padEnd(38)} ${sessionLost}`);
      continue;
    }

    record(route, ok);
    if (leaked) leaks++;

    console.log(
      `  ${ok ? "ok  " : "FAIL"} ${route.padEnd(38)} ${res.status} ` +
        `h1=${hasHeading ? "y" : "n"} reveal=${revealed ? "y" : "n"}` +
        (errored ? " ERROR-BOUNDARY" : "") +
        (leaked ? " SENSITIVE-FIELD-LEAK" : ""),
    );
    if (!ok) console.log(`       ${pageSummary(html)}`);
  }
}

await browser.close();
await prisma.$disconnect();

if (rolesNotSignedIn.length) {
  console.log(
    `\ncould not sign in as ${rolesNotSignedIn.join(", ")} — those routes were never reached`,
  );
}

const unrendered = [...renderedByRoute].filter(([, ok]) => !ok).map(([route]) => route);

console.log(
  `\n${renderedByRoute.size - unrendered.length}/${renderedByRoute.size} routes rendered for at least one role` +
    (leaks ? ` — ${leaks} sensitive-field leak(s)` : ""),
);
if (unrendered.length) {
  console.log("\nnever rendered for any role:");
  for (const route of unrendered) console.log(`  ${route}`);
}
process.exit(unrendered.length || leaks || rolesNotSignedIn.length ? 1 : 0);
