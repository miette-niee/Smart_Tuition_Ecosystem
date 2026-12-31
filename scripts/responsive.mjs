import { describeAccounts, probeAccounts, PROBE_PASSWORD } from "./lib/accounts.mjs";
import { launchBrowser } from "./lib/browser.mjs";
import { signInWithMfa } from "./lib/mfa-login.mjs";
import { gotoSignedIn, NotSignedInError } from "./lib/session.mjs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const WIDTHS = [
  { name: "mobile", width: 375, height: 812 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
];

const { accounts, prisma, source } = await probeAccounts(BASE);
describeAccounts(source, accounts);

const browser = await launchBrowser();
let failures = 0;
let checked = 0;

for (const config of accounts) {
  const { role } = config;
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();

  await signInWithMfa(page, config.email, PROBE_PASSWORD, config.routes[0]);

  console.log(`\n${role}`);

  for (const size of WIDTHS) {
    await page.setViewportSize({ width: size.width, height: size.height });

    for (const route of config.routes) {
      checked++;
      const label = `${route} @${size.width}`.padEnd(38);

      try {
        await gotoSignedIn(page, BASE, route, { waitUntil: "networkidle" });
      } catch (error) {
        if (!(error instanceof NotSignedInError)) throw error;
        failures++;
        console.log(`  FAIL ${label} ${error.message}`);
        continue;
      }

      const result = await page.evaluate(MEASURE);

      const bad = result.pageScrollsSideways || result.offenders.length > 0;

      if (bad) {
        failures++;
        console.log(
          `  FAIL ${label} scrollWidth=${result.scrollWidth} vs ${result.viewport}`,
        );
        for (const offender of result.offenders) {
          console.log(`         ${offender.tag}.${offender.cls} → right ${offender.right}`);
        }
      } else {
        console.log(`  ok   ${label}`);
      }
    }
  }

  await context.close();
}

await browser.close();
await prisma.$disconnect();

console.log(
  `\n${checked - failures}/${checked} views fit${failures ? ` — ${failures} overflow` : ""}`,
);
process.exit(failures ? 1 : 0);
