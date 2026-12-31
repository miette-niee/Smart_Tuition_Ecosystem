const LOGIN_PATH = "/login";

export function isLoginPath(pathname) {
  return pathname === LOGIN_PATH || pathname.startsWith(`${LOGIN_PATH}/`);
}

export class NotSignedInError extends Error {
  constructor(what, landedOn, reason) {
    super(`${what} landed on ${landedOn}${reason ? ` — ${reason}` : ""}`);
    this.name = "NotSignedInError";
    this.landedOn = landedOn;
    this.reason = reason;
  }
}

export async function loginPageMessage(page) {
  const alert = page.locator('[role="alert"]').first();
  const text = await alert.innerText({ timeout: 2000 }).catch(() => "");
  return text.replace(/\s+/g, " ").trim();
}

export async function assertSignedIn(page, email) {
  const landed = new URL(page.url()).pathname;
  if (!isLoginPath(landed)) return;
  throw new NotSignedInError(`sign-in for ${email}`, landed, await loginPageMessage(page));
}

export async function gotoSignedIn(page, base, route, options) {
  await page.goto(base + route, options);
  const landed = new URL(page.url()).pathname;
  if (!isLoginPath(landed)) return;
  throw new NotSignedInError(route, landed, await loginPageMessage(page));
}

const LOADING_TEXT = "Loading…";

export async function settledText(page) {
  await page
    .locator("body")
    .filter({ hasNotText: LOADING_TEXT })
    .waitFor({ timeout: 5000 })
    .catch(() => {});
  return page.locator("body").innerText().catch(() => "");
}

export async function fetchSignedIn(base, route, init) {
  const res = await fetch(base + route, init);
  const landed = new URL(res.url).pathname;
  if (isLoginPath(landed)) {
    throw new NotSignedInError(route, landed, `HTTP ${res.status}`);
  }
  return res;
}
