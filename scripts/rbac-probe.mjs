import { probeAccounts, PROBE_PASSWORD } from "./lib/accounts.mjs";
import { pageSummary } from "./lib/html.mjs";
import { launchBrowser } from "./lib/browser.mjs";
import { signedInPage } from "./lib/mfa-login.mjs";
import { isLoginPath, settledText } from "./lib/session.mjs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const { accounts, prisma, source } = await probeAccounts(BASE);
const browser = await launchBrowser();

console.log(`fixtures from ${source}`);

const signIn = (email, probeRoute) =>
  signedInPage(browser, BASE, email, PROBE_PASSWORD, probeRoute);

const excerpt = (text) => text.replace(/\s+/g, " ").trim().slice(0, 140);

let failures = 0;

const REFUSAL_MARKERS = ["That page does not exist"];
const FAULT_MARKERS = ["$RX", "This page could not load"];

const matches = (html, markers) => markers.some((marker) => html.includes(marker));

async function expectDenied(label, cookie, path, leakedNeedle) {
  const res = await fetch(BASE + path, {
    headers: { cookie: cookie() },
    redirect: "manual",
  });
  const html = await res.text();

  const redirected = res.status >= 300 && res.status < 400;
  const location = res.headers.get("location");

  if (redirected && location && isLoginPath(new URL(location, BASE).pathname)) {
    failures++;
    console.log(`  FAIL  ${label} — not signed in, RBAC never exercised`);
    console.log(`       ${path} redirected to ${location}`);
    return;
  }

  if (leakedNeedle && html.includes(leakedNeedle)) {
    failures++;
    console.log(`  LEAK  ${label}`);
    console.log(`       ${path} — status ${res.status} served "${leakedNeedle}"`);
    return;
  }

  if (matches(html, FAULT_MARKERS)) {
    failures++;
    console.log(`  FAULT ${label} — the page errored, so the refusal proves nothing`);
    console.log(`       ${path} — status ${res.status}`);
    return;
  }

  if (redirected || res.status === 404 || matches(html, REFUSAL_MARKERS)) {
    console.log(`  ok    ${label} — ${redirected ? `redirect ${res.status}` : "refused"}`);
    return;
  }

  failures++;
  console.log(`  WEAK  ${label}`);
  console.log(`       ${path} — status ${res.status}, no denial signal`);
  console.log(`       ${pageSummary(html)}`);
}

function reportAllowedFailure(label, reason, path, text) {
  failures++;
  console.log(`  FAIL  ${label} — ${reason}`);
  console.log(`       ${path}`);
  if (text) console.log(`       ${excerpt(text)}`);
}

async function expectAllowed(label, session, path, expectedNeedle) {
  await session.page.goto(BASE + path, { waitUntil: "domcontentloaded" });

  const landed = new URL(session.page.url()).pathname;
  if (isLoginPath(landed)) {
    reportAllowedFailure(label, `not signed in, landed on ${landed}`, path);
    return;
  }

  const text = await settledText(session.page);

  if (matches(text, FAULT_MARKERS)) {
    reportAllowedFailure(label, "the page errored before it could render", path, text);
    return;
  }

  if (matches(text, REFUSAL_MARKERS)) {
    reportAllowedFailure(label, "refused a record this account owns", path, text);
    return;
  }

  if (expectedNeedle && !text.includes(expectedNeedle)) {
    reportAllowedFailure(label, `rendered without "${expectedNeedle}"`, path, text);
    return;
  }

  console.log(`  ok    ${label} — own data reachable`);
}

console.log("\nparent cannot read another parent's child");

const [linkA, linkB] = await prisma.parentStudentLink.findMany({
  take: 2,
  distinct: ["parentId"],
  include: {
    parent: { include: { user: true } },
    student: { include: { user: true } },
  },
  orderBy: { id: "asc" },
});

if (!linkA || !linkB) {
  console.log("  skipped — need two linked parents in the database");
} else {
  const parentA = await signIn(linkA.parent.user.email, `/parent/progress?child=${linkA.studentId}`);
  await expectAllowed(
    `${linkA.parent.user.name} opens ${linkA.student.user.name}'s progress`,
    parentA,
    `/parent/progress?child=${linkA.studentId}`,
    null,
  );
  await expectDenied(
    `${linkA.parent.user.name} blocked from ${linkB.student.user.name}`,
    parentA.cookie,
    `/parent/progress?child=${linkB.studentId}`,
    linkB.student.user.name,
  );
  await expectDenied(
    `${linkA.parent.user.name} blocked from another child's pickup`,
    parentA.cookie,
    `/parent/pickup?child=${linkB.studentId}`,
    linkB.student.user.name,
  );
  await parentA.close();
}

console.log("\ntutor cannot mark another tutor's session");

const sessions = await prisma.classSession.findMany({
  where: { status: { not: "CANCELLED" } },
  distinct: ["courseOfferingId"],
  include: {
    courseOffering: {
      include: {
        tutor: { include: { user: true } },
        enrolments: {
          where: { status: "ACTIVE" },
          take: 1,
          include: { student: { include: { user: true } } },
        },
      },
    },
  },
  take: 40,
});

const owned = sessions.find((s) => s.courseOffering.enrolments.length > 0);
const other = sessions.find(
  (s) =>
    s.courseOffering.enrolments.length > 0 &&
    s.courseOffering.tutorId !== owned?.courseOffering.tutorId,
);

if (!owned || !other) {
  console.log("  skipped — need two tutors with enrolled sessions");
} else {
  const tutorA = await signIn(owned.courseOffering.tutor.user.email, `/tutor/attendance?session=${owned.id}`);
  await expectAllowed(
    `${owned.courseOffering.tutor.user.name} marks their own session`,
    tutorA,
    `/tutor/attendance?session=${owned.id}`,
    owned.courseOffering.enrolments[0].student.user.name,
  );
  await expectDenied(
    `${owned.courseOffering.tutor.user.name} blocked from ${other.courseOffering.tutor.user.name}'s roster`,
    tutorA.cookie,
    `/tutor/attendance?session=${other.id}`,
    other.courseOffering.enrolments[0].student.user.name,
  );
  await tutorA.close();
}

console.log("\nrole boundaries");

const student = await prisma.user.findFirst({
  where: { role: "STUDENT", status: "ACTIVE", deletedAt: null },
});
if (student) {
  const studentPrefix = "/student";
  const foreignRoutes = accounts
    .filter((account) => account.prefix !== studentPrefix)
    .flatMap((account) => account.routes.slice(0, 2));

  const session = await signIn(student.email, studentPrefix);
  for (const path of foreignRoutes) {
    await expectDenied(`student blocked from ${path}`, session.cookie, path, "<table");
  }
  await session.close();
}

await browser.close();
await prisma.$disconnect();

console.log(
  failures === 0
    ? "\nno cross-account access\n"
    : `\n${failures} authorization problem(s)\n`,
);
process.exit(failures ? 1 : 0);
