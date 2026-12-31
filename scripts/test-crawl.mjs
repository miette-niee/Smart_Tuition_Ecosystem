import { probeAccounts, PROBE_PASSWORD } from "./lib/accounts.mjs";
import { launchBrowser } from "./lib/browser.mjs";
import { signInWithMfa } from "./lib/mfa-login.mjs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const { accounts, prisma } = await probeAccounts(BASE);

const ERROR_MARKERS = [
  /Application error: a server-side exception/i,
  /Internal Server Error/i,
  /Something went wrong/i,
  /This page could not be loaded/i,
  /Unhandled Runtime Error/i,
];



async function resolveIds() {
  const [
    user, student, courseOffering, invoice, homework, quiz, route, reservation,
    page_, leaveRequest, subjectRequest, session, liveQuiz, optionTable,
  ] = await Promise.all([
    prisma.user.findFirst({ where: { role: "STUDENT" }, select: { id: true } }),
    prisma.studentProfile.findFirst({ select: { id: true } }),
    prisma.courseOffering.findFirst({ select: { id: true } }),
    prisma.invoice.findFirst({ select: { id: true } }),
    prisma.homework.findFirst({ select: { id: true } }),
    prisma.quiz.findFirst({ select: { id: true } }),
    prisma.transportRoute.findFirst({ select: { id: true } }),
    prisma.transportReservation.findFirst({ select: { id: true } }),
    prisma.page.findFirst({ select: { key: true } }),
    prisma.approvalRequest.findFirst({ where: { requestKind: "LEAVE" }, select: { id: true } }),
    prisma.approvalRequest.findFirst({ where: { requestKind: "SUBJECT_TEACHING" }, select: { id: true } }),
    prisma.classSession.findFirst({ select: { id: true } }),
    prisma.liveQuizSession.findFirst({ select: { id: true } }),
    Promise.resolve({ table: "grade_level" }),
  ]);
  return {
    userId: user?.id,
    studentId: student?.id,
    courseOfferingId: courseOffering?.id,
    invoiceId: invoice?.id,
    homeworkId: homework?.id,
    quizId: quiz?.id,
    routeId: route?.id,
    reservationId: reservation?.id,
    key: page_?.key,
    applicationId: leaveRequest?.id,
    requestId: subjectRequest?.id,
    sessionId: session?.id,
    liveSessionId: liveQuiz?.id,
    table: optionTable.table,
  };
}

const ids = await resolveIds();

function fill(route) {
  const missing = [];
  const filled = route.replace(/\[(\.\.\.)?(\w+)\]/g, (_, __, name) => {
    const value = ids[name];
    if (!value) missing.push(name);
    return value ?? `MISSING_${name}`;
  });
  return missing.length ? { route: null, missing } : { route: filled, missing: [] };
}

const SHARED = ["/report"];
const SECTIONS = {
  admin: "/admin",
  tutor: "/tutor",
  student: "/student",
  parent: "/parent",
  driver: "/driver",
};

const { execSync } = await import("node:child_process");
const allRoutes = execSync(
  `find src/app -name "page.tsx" | sed 's|^src/app||; s|/page.tsx$||' | sed 's|([^)]*)/||g'`,
  { encoding: "utf8" },
)
  .split("\n")
  .map((r) => r.trim())
  .filter(Boolean)
  .map((r) => (r === "" ? "/" : r));

const results = [];
function record(role, route, status, detail) {
  results.push({ role, route, status, detail });
  const tag = { pass: "ok  ", fail: "FAIL", nodata: "----" }[status];
  console.log(`  ${tag} ${route}${detail ? `  ${detail}` : ""}`);
}

const browser = await launchBrowser();

for (const { role, email } of accounts) {
  const prefix = SECTIONS[role];
  const routes = allRoutes.filter(
    (r) => r.startsWith(prefix) || SHARED.includes(r),
  );

  console.log(`\n${role} (${routes.length} routes)`);

  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await signInWithMfa(page, email, PROBE_PASSWORD, prefix);

  for (const raw of routes) {
    const { route, missing } = fill(raw);
    if (!route) {
      record(role, raw, "nodata", `no ${missing.join("/")} in database`);
      continue;
    }

    const pageErrors = [];
    const failedRequests = [];
    const onPageError = (error) => pageErrors.push(error.message);
    const onRequestFailed = (request) => {
      const url = request.url();
      if (url.includes("_next/static") || url.includes("hmr") || url.includes("/__nextjs")) return;
      const reason = request.failure()?.errorText ?? "unknown";
      if (reason === "net::ERR_ABORTED") return;
      failedRequests.push(`${request.method()} ${url} (${reason})`);
    };
    page.on("pageerror", onPageError);
    page.on("requestfailed", onRequestFailed);

    let status = 0;
    try {
      const response = await page.goto(route, { waitUntil: "domcontentloaded", timeout: 30000 });
      status = response?.status() ?? 0;
      await page.waitForTimeout(400);
    } catch (error) {
      page.off("pageerror", onPageError);
      page.off("requestfailed", onRequestFailed);
      record(role, route, "fail", `navigation threw: ${error.message.split("\n")[0]}`);
      continue;
    }

    const body = await page.locator("body").innerText().catch(() => "");
    page.off("pageerror", onPageError);
    page.off("requestfailed", onRequestFailed);

    const marker = ERROR_MARKERS.find((re) => re.test(body));
    const problems = [];
    if (status >= 500) problems.push(`HTTP ${status}`);
    if (marker) problems.push(`error page: ${body.match(marker)[0]}`);
    if (pageErrors.length) problems.push(`page error: ${pageErrors[0].split("\n")[0]}`);
    if (failedRequests.length) problems.push(`failed request: ${failedRequests[0]}`);

    if (problems.length) record(role, route, "fail", problems.join(" | "));
    else record(role, route, "pass", "");
  }

  await context.close();
}

await browser.close();
await prisma.$disconnect();

const failed = results.filter((r) => r.status === "fail");
const nodata = results.filter((r) => r.status === "nodata");
const passed = results.filter((r) => r.status === "pass");

console.log(
  `\n${passed.length} ok, ${failed.length} failed, ${nodata.length} skipped (no fixture data)`,
);
if (failed.length) {
  console.log("\nFailures:");
  for (const f of failed) console.log(`  ${f.role}  ${f.route}\n      ${f.detail}`);
}
if (nodata.length) {
  console.log("\nSkipped for missing fixture data:");
  for (const n of nodata) console.log(`  ${n.role}  ${n.route} — ${n.detail}`);
}
process.exit(failed.length ? 1 : 0);
