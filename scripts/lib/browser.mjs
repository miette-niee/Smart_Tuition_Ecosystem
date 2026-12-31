import { chromium } from "playwright";

export function launchBrowser() {
  const channel = process.env.PLAYWRIGHT_BROWSER_CHANNEL?.trim();
  return chromium.launch(channel ? { channel } : {});
}
