import { probeAccounts, PROBE_PASSWORD } from "./lib/accounts.mjs";
import { launchBrowser } from "./lib/browser.mjs";
import { signInWithMfa } from "./lib/mfa-login.mjs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const { accounts, prisma } = await probeAccounts(BASE);

const accountFor = (role) => {
  const account = accounts.find((candidate) => candidate.role === role);
  if (!account) throw new Error(`No ACTIVE ${role} in the database to run auth checks against.`);
  return account;
};

const STUDENT = accountFor("student").email;
const ADMIN = accountFor("admin").email;
const results = [];

function record(id, label, pass, detail) {
  results.push({ id, label, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"} ${id}: ${label}${detail ? ` — ${detail}` : ""}`);
}

const browser = await launchBrowser();
const stamp = Date.now();

{
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  const email = `test.student.${stamp}@example.com`;
  await page.goto("/register", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Full Name").fill("Test Student One");
  await page.locator('input[name="email"]').fill(email);
  await page.getByLabel("Phone").fill("0123456789");
  await page.locator('button[aria-haspopup="listbox"]').nth(1).click();
  await page.getByRole("option").nth(1).click();
  await page.locator('input[name="password"]').fill("Passw0rd!23");
  await page.locator('input[name="confirmPassword"]').fill("Passw0rd!23");
  await page.getByRole("button", { name: /create account|register|sign up/i }).click();
  await page.waitForTimeout(1500);
  const bodyText = await page.locator("body").innerText();
  const created = /account created|admin needs to approve/i.test(bodyText);
  const user = await prisma.user.findUnique({ where: { email }, select: { status: true, role: true } });
  record(
    "TC-AUTH-001",
    "Self-register as Student — happy path",
    created && user?.status === "PENDING" && user?.role === "STUDENT",
    `page="${bodyText.slice(0, 80).replace(/\n/g, " ")}" dbUser=${JSON.stringify(user)}`,
  );
  await context.close();
}

{
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  const existingEmail = STUDENT;
  await page.goto("/register", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Full Name").fill("Duplicate Test");
  await page.getByLabel("Email").fill(existingEmail);
  await page.getByLabel("Phone").fill("0123456789");
  await page.locator('button[aria-haspopup="listbox"]').nth(1).click();
  await page.getByRole("option").nth(1).click();
  await page.locator('input[name="password"]').fill("Passw0rd!23");
  await page.locator('input[name="confirmPassword"]').fill("Passw0rd!23");
  await page.getByRole("button", { name: /create account|register|sign up/i }).click();
  await page.waitForTimeout(1000);
  const bodyText = await page.locator("body").innerText();
  record(
    "TC-AUTH-004",
    "Register — duplicate email rejected",
    /already (uses|registered)/i.test(bodyText),
    bodyText.slice(0, 150).replace(/\n/g, " "),
  );
  await context.close();
}

{
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await page.goto("/register", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Full Name").fill("Val Test");
  await page.getByLabel("Email").fill(`val.test.${stamp}@example.com`);
  await page.getByLabel("Phone").fill("0123456789");
  await page.locator('button[aria-haspopup="listbox"]').nth(1).click();
  await page.getByRole("option").nth(1).click();
  await page.locator('input[name="password"]').fill("short1");
  await page.locator('input[name="confirmPassword"]').fill("short1");
  await page.getByRole("button", { name: /create account|register|sign up/i }).click();
  await page.waitForTimeout(800);
  const bodyText = await page.locator("body").innerText();
  record(
    "TC-AUTH-005",
    "Register — short password validation error",
    /at least 10 characters/i.test(bodyText),
    bodyText.slice(0, 150).replace(/\n/g, " "),
  );
  await context.close();
}

async function attemptLogin(email, password) {
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole("button", { name: /sign in|log in/i }).click();
  await Promise.race([
    page.waitForURL((u) => u.pathname !== "/login", { timeout: 8000 }).catch(() => {}),
    page.getByText(/did not match an active account/i).waitFor({ timeout: 8000 }).catch(() => {}),
  ]);
  await page.waitForTimeout(300);
  const url = page.url();
  const bodyText = await page.locator("body").innerText();
  await context.close();
  return { url, bodyText };
}

{
  const { url } = await attemptLogin(STUDENT, PROBE_PASSWORD);
  record("TC-AUTH-019", "Login — active account, correct credentials", !url.includes("/login") || url.includes("/login/mfa"), url);
}
{
  const { url, bodyText } = await attemptLogin(STUDENT, "wrong-password-xyz");
  record(
    "TC-AUTH-020",
    "Login — wrong password shows vague error",
    url.includes("/login") && /did not match an active account/i.test(bodyText),
    bodyText.slice(0, 150).replace(/\n/g, " "),
  );
}
{
  const { url, bodyText } = await attemptLogin("nobody-such-user@example.com", "whatever123");
  record(
    "TC-AUTH-021",
    "Login — unknown email shows vague error",
    url.includes("/login") && /did not match an active account/i.test(bodyText),
    bodyText.slice(0, 150).replace(/\n/g, " "),
  );
}

{
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  record("TC-AUTH-024", "Unauthenticated -> /admin redirects to /login", page.url().includes("/login"), page.url());
  await context.close();
}

{
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await signInWithMfa(page, STUDENT, PROBE_PASSWORD, "/student");
  await page.goto("/admin/users", { waitUntil: "domcontentloaded" });
  record(
    "TC-AUTH-025",
    "Student hitting /admin/users is blocked (now via /access-denied, not own-home redirect — plan is stale here)",
    page.url().endsWith("/access-denied"),
    page.url(),
  );
  await context.close();
}

{
  const email = `test.student.${stamp}@example.com`;
  const target = await prisma.user.findUnique({ where: { email } });
  if (!target) {
    record("TC-AUTH-006", "Admin approves a Pending account", false, "setup failed — no pending user from TC-AUTH-001");
  } else {
    const context = await browser.newContext({ baseURL: BASE });
    const page = await context.newPage();
    await signInWithMfa(page, ADMIN, PROBE_PASSWORD, "/admin/users");
    await page.goto("/admin/users", { waitUntil: "domcontentloaded" });
    const searchBox = page.getByPlaceholder(/search/i).first();
    await searchBox.fill(email);
    await page.waitForTimeout(2000);
    const row = page.locator("tr", { hasText: email });
    const approveBtn = row.getByRole("button", { name: /approve/i });
    const visible = await approveBtn.isVisible().catch(() => false);
    if (visible) {
      await approveBtn.click();
      await page.waitForTimeout(1500);
    }
    const after = await prisma.user.findUnique({ where: { email }, select: { status: true } });
    record(
      "TC-AUTH-006",
      "Admin approves a Pending account",
      after?.status === "ACTIVE",
      `approveBtnVisible=${visible} statusAfter=${after?.status}`,
    );

    if (after?.status === "ACTIVE") {
      await page.goto("/admin/users", { waitUntil: "domcontentloaded" });
      await searchBox.fill(email);
      await page.waitForTimeout(2000);
      const suspendBtn = page.locator("tr", { hasText: email }).getByRole("button", { name: /suspend/i });
      const suspendVisible = await suspendBtn.isVisible().catch(() => false);
      if (suspendVisible) {
        await suspendBtn.click();
        await page.getByRole("button", { name: /^confirm$/i }).click();
        await page.waitForTimeout(1500);
      }
      const afterSuspend = await prisma.user.findUnique({ where: { email }, select: { status: true } });
      record(
        "TC-AUTH-008",
        "Admin suspends an Active account",
        afterSuspend?.status === "SUSPENDED",
        `suspendBtnVisible=${suspendVisible} statusAfter=${afterSuspend?.status}`,
      );

      if (afterSuspend?.status === "SUSPENDED") {
        const { url: suspendedUrl, bodyText: suspendedBody } = await attemptLogin(email, "Passw0rd!23");
        record(
          "TC-AUTH-018",
          "Suspended account cannot sign in",
          suspendedUrl.includes("/login") && /did not match an active account/i.test(suspendedBody),
          suspendedBody.slice(0, 150).replace(/\n/g, " "),
        );

        await page.goto("/admin/users", { waitUntil: "domcontentloaded" });
        await searchBox.fill(email);
        await page.waitForTimeout(2000);
        const reactivateBtn = page.locator("tr", { hasText: email }).getByRole("button", { name: /reactivate/i });
        const reactivateVisible = await reactivateBtn.isVisible().catch(() => false);
        if (reactivateVisible) {
          await reactivateBtn.click();
          await page.waitForTimeout(1500);
        }
        const afterReactivate = await prisma.user.findUnique({ where: { email }, select: { status: true } });
        record(
          "TC-AUTH-009",
          "Admin reactivates a Suspended account",
          afterReactivate?.status === "ACTIVE",
          `reactivateBtnVisible=${reactivateVisible} statusAfter=${afterReactivate?.status}`,
        );
      }
    }
    await context.close();
  }
}

{
  const email = `pending.check.${stamp}@example.com`;
  await prisma.$transaction(async (tx) => {
    const grade = await tx.gradeLevel.findFirst({ where: { isActive: true } });
    const bcrypt = await import("bcryptjs");
    const hash = await bcrypt.default.hash("Passw0rd!23", 10);
    const user = await tx.user.create({
      data: { name: "Pending Check", email, phone: "0123456789", passwordHash: hash, role: "STUDENT", status: "PENDING" },
    });
    await tx.studentProfile.create({ data: { userId: user.id, gradeLevelId: grade.id } });
  });
  const { url, bodyText } = await attemptLogin(email, "Passw0rd!23");
  record(
    "TC-AUTH-017",
    "Pending account cannot sign in",
    url.includes("/login") && /did not match an active account/i.test(bodyText),
    bodyText.slice(0, 150).replace(/\n/g, " "),
  );
  await prisma.user.delete({ where: { email } }).catch(() => {});
}

{
  const context = await browser.newContext({ baseURL: BASE });
  const page = await context.newPage();
  await signInWithMfa(page, STUDENT, PROBE_PASSWORD, "/student");
  await page.locator("button[aria-expanded]").filter({ hasText: "Siti Rahman" }).click();
  await page.getByRole("button", { name: /sign out/i }).click();
  await page.waitForURL((u) => u.pathname === "/login", { timeout: 8000 }).catch(() => {});
  record("TC-AUTH-023", "Logout redirects to /login", page.url().includes("/login"), page.url());
  await context.close();
}

await browser.close();
await prisma.$disconnect();

const failed = results.filter((r) => !r.pass);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length) {
  console.log("\nFailures:");
  for (const f of failed) console.log(`  - ${f.id}: ${f.label}\n    ${f.detail}`);
}
process.exit(failed.length ? 1 : 0);
