import { parse } from "node-html-parser";
import { describeAccounts, probeAccounts, PROBE_PASSWORD } from "./lib/accounts.mjs";
import { launchBrowser } from "./lib/browser.mjs";
import { signedInCookie } from "./lib/mfa-login.mjs";
import { fetchSignedIn, NotSignedInError } from "./lib/session.mjs";

const BASE = process.argv[2] ?? "http://localhost:3100";
const { accounts, prisma, source } = await probeAccounts(BASE);

function accessibleName(node, root) {
  const aria = node.getAttribute("aria-label");
  if (aria?.trim()) return aria.trim();

  const labelledBy = node.getAttribute("aria-labelledby");
  if (labelledBy) {
    const target = root.querySelector(`#${CSS_ESCAPE(labelledBy)}`);
    if (target?.text.trim()) return target.text.trim();
  }

  const id = node.getAttribute("id");
  if (id) {
    const label = root.querySelector(`label[for="${CSS_ESCAPE(id)}"]`);
    if (label?.text.trim()) return label.text.trim();
  }

  let parent = node.parentNode;
  while (parent && parent.tagName) {
    if (parent.tagName === "LABEL" && parent.text.trim()) return parent.text.trim();
    parent = parent.parentNode;
  }

  const title = node.getAttribute("title");
  if (title?.trim()) return title.trim();

  return node.text?.trim() || "";
}

const CSS_ESCAPE = (value) => value.replace(/["\\]/g, "\\$&");

const classesOf = (node) => node.getAttribute("class") ?? "";

function hiddenOnMobile(node) {
  let current = node;
  while (current && current.tagName) {
    const classes = classesOf(current);
    if (
      /(^|\s)hidden(\s|$)/.test(classes) &&
      /(sm|md|lg|xl):(block|flex|grid|table|inline)/.test(classes)
    ) {
      return true;
    }
    current = current.parentNode;
  }
  return false;
}

function hiddenFromEveryone(node) {
  let current = node;
  while (current && current.tagName) {
    if (current.getAttribute("aria-hidden") === "true") return true;
    const shownAtBreakpoint = /(sm|md|lg|xl):(block|flex|grid|table|inline)/.test(classesOf(current));
    if (current.hasAttribute("hidden") && !shownAtBreakpoint) return true;
    if (/(^|\s)hidden(\s|$)/.test(classesOf(current)) && !shownAtBreakpoint) return true;
    current = current.parentNode;
  }
  return false;
}

const TOO_SHORT = /(^|\s)(h-(?:[0-9]|10))(\s|$)/;

function auditMobile(root) {
  const issues = [];

  for (const node of root.querySelectorAll("button, a[href], input, select")) {
    const type = (node.getAttribute("type") ?? "").toLowerCase();
    if (type === "hidden" || type === "checkbox" || type === "radio") continue;
    if (hiddenOnMobile(node) || hiddenFromEveryone(node)) continue;

    const classes = classesOf(node);
    const match = classes.match(TOO_SHORT);
    if (match) {
      issues.push(
        `touch target below 44px: <${node.tagName.toLowerCase()}> has "${match[2]}" ` +
          `(${accessibleName(node, root).slice(0, 24) || "unnamed"})`,
      );
    }
  }

  for (const node of root.querySelectorAll("[class]")) {
    if (hiddenOnMobile(node)) continue;
    for (const { groups } of classesOf(node).matchAll(
      /(?:^|\s)(?<prop>w|min-w)-\[(?<px>\d+)px\]/g,
    )) {
      const { prop, px } = groups;
      if (Number(px) > 360) {
        issues.push(`fixed ${prop}-[${px}px] wider than a 375px viewport`);
      }
    }
  }

  for (const node of root.querySelectorAll("[class]")) {
    const match = classesOf(node).match(/text-\[(\d+)px\]/);
    if (match && Number(match[1]) < 10) {
      issues.push(`text-[${match[1]}px] is below any readable minimum`);
    }
  }

  for (const table of root.querySelectorAll("table")) {
    if (hiddenOnMobile(table) || hiddenFromEveryone(table)) continue;
    let ancestor = table.parentNode;
    let scrollable = false;
    while (ancestor && ancestor.tagName) {
      if (/overflow-x-auto|overflow-auto|overflow-x-scroll/.test(classesOf(ancestor))) {
        scrollable = true;
        break;
      }
      ancestor = ancestor.parentNode;
    }
    if (!scrollable) {
      issues.push("table visible at 375px with no horizontal scroll container");
    }
  }

  return issues;
}

function auditPage(html, route) {
  const issues = [];
  const root = parse(html);

  const headings = root.querySelectorAll("h1, h2, h3, h4, h5, h6");
  const h1s = headings.filter((node) => node.tagName === "H1");

  if (h1s.length === 0) issues.push("no <h1>");
  if (h1s.length > 1) {
    issues.push(`${h1s.length} <h1> elements (${h1s.map((h) => h.text.trim().slice(0, 20)).join(" | ")})`);
  }

  let previous = 0;
  for (const heading of headings) {
    const level = Number(heading.tagName[1]);
    if (previous && level > previous + 1) {
      issues.push(
        `heading jump h${previous}→h${level} at "${heading.text.trim().slice(0, 28)}"`,
      );
    }
    previous = level;
  }

  for (const control of root.querySelectorAll("input, select, textarea")) {
    const type = (control.getAttribute("type") ?? "").toLowerCase();
    if (type === "hidden") continue;
    if (hiddenFromEveryone(control)) continue;
    if (!accessibleName(control, root)) {
      issues.push(
        `unlabelled ${control.tagName.toLowerCase()}${type ? `[type=${type}]` : ""}` +
          `${control.getAttribute("name") ? ` name=${control.getAttribute("name")}` : ""}`,
      );
    }
  }

  for (const node of root.querySelectorAll("button")) {
    if (!accessibleName(node, root)) issues.push("button with no accessible name");
  }
  for (const node of root.querySelectorAll("a")) {
    if (!node.getAttribute("href")) continue;
    if (!accessibleName(node, root)) issues.push(`link with no text (href=${node.getAttribute("href")})`);
  }

  for (const img of root.querySelectorAll("img")) {
    if (img.getAttribute("alt") === null) issues.push("img without alt");
  }

  for (const table of root.querySelectorAll("table")) {
    if (hiddenFromEveryone(table)) continue;
    if (!table.querySelector("caption")) issues.push("table without <caption>");
  }

  for (const node of root.querySelectorAll("[tabindex]")) {
    const value = Number(node.getAttribute("tabindex"));
    if (value > 0) issues.push(`positive tabindex=${value}`);
  }

  const html5 = root.querySelector("html");
  if (html5 && !html5.getAttribute("lang")) issues.push("<html> without lang");

  if (h1s.length === 1) {
    const heading = h1s[0];
    const classes = heading.getAttribute("class") ?? "";
    if (!classes.includes("text-xl")) {
      issues.push(`h1 not using the PageHeader style (class="${classes.slice(0, 40)}")`);
    }
  }

  issues.push(...auditMobile(root));

  return { route, issues };
}

let totalIssues = 0;
let pages = 0;

const browser = await launchBrowser();

describeAccounts(source, accounts);

for (const config of accounts) {
  const { role } = config;
  const cookie = await signedInCookie(browser, BASE, config.email, PROBE_PASSWORD, config.routes[0]);
  console.log(`\n${role}`);

  for (const route of config.routes) {
    pages++;

    let html;
    try {
      html = await (await fetchSignedIn(BASE, route, { headers: { cookie: cookie() } })).text();
    } catch (error) {
      if (!(error instanceof NotSignedInError)) throw error;
      totalIssues++;
      console.log(`  FAIL ${route} — ${error.message}`);
      continue;
    }

    const { issues } = auditPage(html, route);
    totalIssues += issues.length;

    if (issues.length === 0) {
      console.log(`  ok   ${route}`);
    } else {
      console.log(`  ${String(issues.length).padStart(2)}x  ${route}`);
      for (const issue of [...new Set(issues)]) {
        const count = issues.filter((i) => i === issue).length;
        console.log(`         - ${issue}${count > 1 ? ` (x${count})` : ""}`);
      }
    }
  }
}

await browser.close();
await prisma.$disconnect();

console.log(`\n${pages} pages audited, ${totalIssues} issues`);
process.exit(totalIssues ? 1 : 0);
