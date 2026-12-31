import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl = process.env.CAPACITOR_SERVER_URL;

if (!serverUrl) {
  throw new Error(
    "CAPACITOR_SERVER_URL is required. Set it to the https:// origin the app should load " +
      "(e.g. https://app.brightpathtuition.com), or to your local dev server when developing.",
  );
}

const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(serverUrl);

const config: CapacitorConfig = {
  appId: "com.brightpathtuition.app",
  appName: "Tuition Center",
  webDir: "public",
  server: {
    url: serverUrl,
    cleartext: isLocalhost,
  },
  ios: {
    contentInset: "automatic",
  },
};

export default config;
