import { describeAccounts, probeAccounts, PROBE_PASSWORD } from "./lib/accounts.mjs";
import { launchBrowser } from "./lib/browser.mjs";
import { signInWithMfa } from "./lib/mfa-login.mjs";
import { isLoginPath, settledText } from "./lib/session.mjs";
import { fixturesFor, fillRoute, closeFixtures } from "./lib/route-fixtures.mjs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const { accounts, allRoutes, prisma, source } = await probeAccounts(BASE, { dynamic: true });

const SHARED_PREFIXES = ["/verify"];

const DENIED_MARKERS = [
  /That page does not exist/i,
  /do not have permission/i,
  /not on your timetable/i,
  /no longer exists/i,
  /could not load/i,
  /Nothing here yet/i,
  /not found/i,
  /belong to someone else/i,
  /can.t be rescheduled/i,
];

const ERROR_MARKERS = [
  /Application error: a server-side exception/i,
  /Internal Server Error/i,
  /Unhandled Runtime Error/i,
];

const SENSITIVE = ["passwordHash", "totpSecret", "recoveryCodeHash", "resetTokenHash"];

function withSharedPrefixes(owned) {
  const shared = allRoutes.filter((route) =>
    SHARED_PREFIXES.some((prefix) => route.startsWith(prefix)),
  );
  return [...new Set([...owned, ...shared])];
}

const CROSS_ACCOUNT_IS_ALLOWED = new Set(["admin"]);

const PARAM_ALIASES = {
  "/student/timetable/reschedule/[sessionId]": { sessionId: "rescheduleSessionId" },
  "/tutor/quizzes/[quizId]/[studentId]": { quizId: "gradedQuizId", studentId: "gradedStudentId" },
  "/parent/quiz/[quizId]": { quizId: "gradedQuizId" },
};

function idsFor(pattern, ids) {
  const aliases = PARAM_ALIASES[pattern];
  if (!aliases) return ids;
  const resolved = { ...ids };
  for (const [param, source] of Object.entries(aliases)) resolved[param] = ids[source] ?? null;
  return resolved;
}

const ROUTE_QUERY = {
  "/parent/homework/[homeworkId]": (ids) => (ids.studentId ? `?child=${ids.studentId}` : ""),
  "/parent/quiz/[quizId]": (ids) => (ids.studentId ? `?child=${ids.studentId}` : ""),
  "/tutor/live-quizzes/[liveQuizId]/discuss": (ids) =>
    ids.liveSessionId ? `?sessionId=${ids.liveSessionId}` : "",
};

function queryFor(pattern, ids) {
  const build = ROUTE_QUERY[pattern];
  return build ? build(ids) : "";
}

const QUERY_PROBES = [
  { role: "parent", path: "/parent/pickup", param: "child", from: "studentId" },
  { role: "tutor", path: "/tutor/gradebook", param: "student", from: "studentId" },
  { role: "tutor", path: "/tutor/homework/new", param: "courseOfferingId", from: "courseOfferingId" },
  { role: "tutor", path: "/tutor/quizzes/new", param: "courseOfferingId", from: "courseOfferingId" },
  { role: "tutor", path: "/tutor/live-quizzes/new", param: "courseOfferingId", from: "courseOfferingId" },
  { role: "tutor", path: "/tutor/messages", param: "thread", from: "threadId" },
  { role: "tutor", path: "/tutor/replacements", param: "session", from: "sessionId" },
];

async function visit(page, url) {
  let status = 0;
  try {
    const response = await page.goto(url, { waitUntil: "domcontentloaded" });
    status = response?.status() ?? 0;
  } catch (error) {
    if (/Download is starting/i.test(String(error.message))) return { status: 200, body: "", download: true };
    throw error;
  }
  const body = await settledText(page);
  return { status, body, download: false };
}

function classify(status, landedPath, requestedPath, body) {
  if (isLoginPath(landedPath)) return "signed-out";
  if (ERROR_MARKERS.some((re) => re.test(body))) return "server-error";
  if (status >= 500) return "server-error";
  if (status === 404 || status === 403) return "denied";
  if (landedPath !== requestedPath) return "denied";
  if (DENIED_MARKERS.some((re) => re.test(body))) return "denied";
  if (status === 200) return "rendered";
  return "other";
}

describeAccounts(source, accounts);

const browser = await launchBrowser();

let checked = 0;
let problems = 0;
const leakCandidates = [];

for (const { role, email, prefix, routes: owned } of accounts) {
  const routes = withSharedPrefixes(owned);
  if (routes.length === 0) continue;

  const { own, foreign } = await fixturesFor(role, email, BASE);
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await signInWithMfa(page, email, PROBE_PASSWORD, prefix);

  console.log(`\n${role} (${routes.length} dynamic routes)`);

  for (const pattern of routes) {
    const ownFill = fillRoute(pattern, idsFor(pattern, own));
    const foreignFill = fillRoute(pattern, idsFor(pattern, foreign));

    if (!ownFill.route) {
      console.log(`  ---- ${pattern}  no seeded ${ownFill.missing.join("/")}`);
      continue;
    }

    checked++;
    const ownVisit = await visit(page, BASE + ownFill.route + queryFor(pattern, own));
    const ownVerdict = ownVisit.download
      ? "rendered"
      : classify(ownVisit.status, new URL(page.url()).pathname, ownFill.route, ownVisit.body);
    const ownHtml = ownVisit.download ? "" : await page.content();
    const leaked = SENSITIVE.filter((f) => new RegExp(`\\\\?"${f}\\\\?"\\s*:`).test(ownHtml));

    if (ownVerdict === "server-error" || ownVerdict === "signed-out" || leaked.length) {
      problems++;
      console.log(`  FAIL ${pattern}`);
      console.log(`         own id -> ${ownVerdict}${leaked.length ? ` LEAKED ${leaked.join(",")}` : ""}`);
      continue;
    }

    const sameIds = foreignFill.route === ownFill.route;
    if (!foreignFill.route || sameIds) {
      console.log(`  ok   ${pattern.padEnd(52)} own=${ownVerdict}  foreign=n/a`);
      continue;
    }

    checked++;
    const foreignVisit = await visit(page, BASE + foreignFill.route + queryFor(pattern, foreign));
    const foreignVerdict = foreignVisit.download
      ? "rendered"
      : classify(foreignVisit.status, new URL(page.url()).pathname, foreignFill.route, foreignVisit.body);

    if (foreignVerdict === "rendered" && !CROSS_ACCOUNT_IS_ALLOWED.has(role)) {
      problems++;
      leakCandidates.push({ role, pattern, route: foreignFill.route, chars: foreignVisit.body.length });
      console.log(`  LEAK? ${pattern.padEnd(51)} own=${ownVerdict}  foreign=RENDERED (${foreignVisit.body.length} chars)`);
    } else {
      const note = foreignVerdict === "rendered" ? "rendered (allowed for this role)" : foreignVerdict;
      console.log(`  ok   ${pattern.padEnd(52)} own=${ownVerdict}  foreign=${note}`);
    }
  }

  for (const probe of QUERY_PROBES.filter((q) => q.role === role)) {
    const mine = own[probe.from];
    const theirs = foreign[probe.from];
    if (!mine || !theirs || mine === theirs) {
      console.log(`  ---- ${probe.path}?${probe.param}=  no distinct fixture`);
      continue;
    }

    checked += 2;
    const ownVisit = await visit(page, `${BASE}${probe.path}?${probe.param}=${mine}`);
    const foreignVisit = await visit(page, `${BASE}${probe.path}?${probe.param}=${theirs}`);
    const ownVerdict = classify(ownVisit.status, new URL(page.url()).pathname, probe.path, ownVisit.body);
    const foreignVerdict = classify(
      foreignVisit.status,
      new URL(page.url()).pathname,
      probe.path,
      foreignVisit.body,
    );

    const label = `${probe.path}?${probe.param}=`;
    const marker = foreign.marker;
    const showsForeignSubject = Boolean(marker) && foreignVisit.body.includes(marker);

    if (showsForeignSubject) {
      problems++;
      leakCandidates.push({ role, pattern: label, route: `${probe.path}?${probe.param}=${theirs}` });
      console.log(`  LEAK  ${label.padEnd(51)} rendered "${marker}" for a foreign ${probe.param}`);
    } else {
      console.log(
        `  ok   ${label.padEnd(52)} own=${ownVerdict}  foreign=${foreignVerdict}, no foreign data shown`,
      );
    }
  }

  await context.close();
}

await browser.close();
await closeFixtures();
await prisma.$disconnect();

console.log(`\n${checked} probes across dynamic routes — ${problems} needing review`);
if (leakCandidates.length) {
  console.log("\nRoutes that rendered another user's id (verify each by hand):");
  for (const c of leakCandidates) console.log(`  ${c.role.padEnd(8)} ${c.route}`);
}
process.exit(problems ? 1 : 0);
