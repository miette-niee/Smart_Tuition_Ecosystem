import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/Toast";
import { OfflineOverlay } from "@/components/feature/OfflineOverlay";
import { ServiceWorkerRegistration } from "@/components/feature/ServiceWorkerRegistration";
import { TooltipLayer } from "@/components/ui/TooltipLayer";
import { cookies } from "next/headers";
import { THEME_COOKIE, resolveTheme } from "@/lib/theme";
import { UI_STYLE_COOKIE, resolveUiStyle } from "@/lib/uiStyle";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Tuition Center",
  description: "Scheduling, attendance, fees and transport for one tuition center.",
  robots: { index: false, follow: false },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Tuition Center",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#18181b",
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme={resolveTheme((await cookies()).get(THEME_COOKIE)?.value)}
      data-style={resolveUiStyle((await cookies()).get(UI_STYLE_COOKIE)?.value)}
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-page text-primary">
        <ToastProvider>{children}</ToastProvider>
        <OfflineOverlay />
        <ServiceWorkerRegistration />
        <TooltipLayer />
      </body>
    </html>
  );
}
