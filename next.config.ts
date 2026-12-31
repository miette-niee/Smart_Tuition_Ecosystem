import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  turbopack: {
    root: __dirname,
  },
  allowedDevOrigins: ["127.0.0.1", "*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.io", "*.ngrok.app"],
  experimental: {
    staleTimes: { dynamic: 0, static: 30 },
    serverActions: {
      bodySizeLimit: "50mb",
      allowedOrigins:
        process.env.NODE_ENV === "production"
          ? []
          : ["*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.io", "*.ngrok.app"],
    },
  },
  async headers() {
    const isDev = process.env.NODE_ENV !== "production";
    const scriptSrc = isDev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
      : "script-src 'self' 'unsafe-inline'";
    const commonHeaders = (frameAncestors: string) => [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), geolocation=(self), microphone=(self)" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
      {
        key: "Content-Security-Policy",
        value: [
          "default-src 'self'",
          scriptSrc,
          "style-src 'self' 'unsafe-inline'",
          "img-src 'self' data: blob:",
          "font-src 'self' data:",
          "connect-src 'self'",
          frameAncestors,
          "object-src 'none'",
          "base-uri 'self'",
          "form-action 'self'",
        ].join("; "),
      },
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains",
      },
    ];
    return [
      {
        source: "/((?!api/files/).*)",
        headers: [{ key: "X-Frame-Options", value: "DENY" }, ...commonHeaders("frame-ancestors 'none'")],
      },
      {
        source: "/api/files/:path*",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }, ...commonHeaders("frame-ancestors 'self'")],
      },
    ];
  },
};

export default nextConfig;
