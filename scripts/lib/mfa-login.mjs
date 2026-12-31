import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TOTP, Secret } from "otpauth";
import { assertSignedIn, NotSignedInError } from "./session.mjs";

const CACHE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", ".mfa-secrets");
const CACHE_FILE = path.join(CACHE_DIR, "secrets.json");

function loadCache() {
  if (!existsSync(CACHE_FILE)) return {};
  return JSON.parse(readFileSync(CACHE_FILE, "utf8"));
}

function saveCache(cache) {
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
}

function codeFor(secretBase32) {
  const totp = new TOTP({
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secretBase32),
  });
  return totp.generate();
}

async function fillOtp(page, code) {
  await page.getByLabel("Digit 1 of 6").click();
  await page.keyboard.type(code, { delay: 40 });
  for (let i = 0; i < 6; i++) {
    const box = page.getByLabel(`Digit ${i + 1} of 6`);
    if ((await box.inputValue()) !== code[i]) {
      await box.fill(code[i]);
    }
  }
}

export async function signInWithMfa(page, email, password, probeRoute) {
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await page.fill('input[name="email"]', email);
  await page.fill('input[name="password"]', password);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith("/login") || url.pathname === "/login/mfa", {
      timeout: 30000,
    }),
    page.click('button[type="submit"]'),
  ]);

  if (!page.url().includes("/login/mfa")) {
    await page.goto(probeRoute, { waitUntil: "domcontentloaded" });
  }

  if (!page.url().includes("/login/mfa")) {
    await assertSignedIn(page, email);
    return;
  }

  const cache = loadCache();

  const isEnroll = await page.getByText("Set up your authenticator").isVisible().catch(() => false);
  if (isEnroll) {
    const secret = await page.locator("p.truncate.text-sm.font-medium").first().innerText();
    await fillOtp(page, codeFor(secret));
    await page.getByRole("button", { name: "Confirm" }).click();
    await page.getByText("Save your recovery codes").waitFor({ timeout: 10000 });
    await page.getByLabel(/I've saved these codes/).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 15000 });

    cache[email] = secret;
    saveCache(cache);
    await assertSignedIn(page, email);
    return;
  }

  let secret = cache[email];

  if (!secret) {
    await clearEnrollment(email);
    await page.goto(probeRoute ?? "/", { waitUntil: "domcontentloaded" });
    if (!page.url().includes("/login/mfa")) return;
    const fresh = await page.locator("p.truncate.text-sm.font-medium").first().innerText();
    await fillOtp(page, codeFor(fresh));
    await page.getByRole("button", { name: "Confirm" }).click();
    await page.getByText("Save your recovery codes").waitFor({ timeout: 10000 });
    await page.getByLabel(/I've saved these codes/).check();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 15000 });
    cache[email] = fresh;
    saveCache(cache);
    await assertSignedIn(page, email);
    return;
  }

  await fillOtp(page, codeFor(secret));
  await page.getByRole("button", { name: /^Verify$/ }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 15000 });
  await assertSignedIn(page, email);
}

async function clearEnrollment(email) {
  const { branchPrisma } = await import("./branch-db.mjs");
  const { prisma } = await branchPrisma();
  try {
    await prisma.user.update({
      where: { email },
      data: { totpSecret: null, totpEnabledAt: null },
    });
  } finally {
    await prisma.$disconnect();
  }
}

export async function signedInPage(browser, base, email, password, probeRoute) {
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  try {
    await signInWithMfa(page, email, password, probeRoute);
    const cookies = await context.cookies();
    if (!cookies.some((c) => c.name === "authjs.session-token")) {
      throw new NotSignedInError(
        `sign-in for ${email}`,
        new URL(page.url()).pathname,
        "no session cookie was set",
      );
    }
    const header = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
    return { page, cookie: () => header, close: () => context.close() };
  } catch (error) {
    await context.close();
    throw error;
  }
}

export async function signedInCookie(browser, base, email, password, probeRoute) {
  const session = await signedInPage(browser, base, email, password, probeRoute);
  try {
    return session.cookie;
  } finally {
    await session.close();
  }
}
