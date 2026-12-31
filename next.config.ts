import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emits .next/standalone — a self-contained server with only the
  // node_modules it actually imports, which is what the Dockerfile copies
  // into the runtime image for Fargate. Without this the image has to carry
  // the entire dev dependency tree.
  output: "standalone",
  poweredByHeader: false,
  // A stray package-lock.json in C:\Users\USER made Turbopack infer the wrong
  // workspace root. Pin it to this project.
  turbopack: {
    root: __dirname,
  },
  // Lets the dev server accept requests through an ngrok tunnel instead of
  // only localhost — without this, Next.js's dev-mode cross-origin guard
  // silently blocks requests to dev-only endpoints (including RSC/page
  // data) whose Host doesn't match what the server was started on.
  // Dev-mode only; has no effect on `next start`/the standalone production
  // build this config's `output` line already targets.
  // "127.0.0.1" is here for the same reason: the guard allowlists the
  // hostname the dev server was started on ("localhost") plus whatever is
  // listed here, so opening the very same server at http://127.0.0.1:3000
  // otherwise 403s every /_next dev asset and the page never hydrates.
  allowedDevOrigins: ["127.0.0.1", "*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.io", "*.ngrok.app"],
  experimental: {
    staleTimes: { dynamic: 0, static: 30 },
    serverActions: {
      // Next.js caps a Server Action request body at 1MB by default, but
      // homework/class-material/MC uploads advertise up to 10MB per file —
      // and several of those inputs accept multiple files in one submit.
      // Left unset, any upload anywhere near what the UI promises throws
      // "Body exceeded 1 MB limit" instead of actually accepting the file.
      bodySizeLimit: "50mb",
      // Server Actions compare the request's Origin against the server's
      // own Host as CSRF protection and reject a mismatch — same-origin
      // only unless listed here. Through ngrok the browser's Origin is the
      // tunnel's hostname, which doesn't match on its own, so *every*
      // Server Action (this AI Assistant's Send button included — that's
      // what reported as "can't click Send," not a UI bug) silently fails
      // the CSRF check with no page-visible error. Unlike allowedDevOrigins
      // above, this one isn't dev-only — it'd matter for a real deployment
      // behind any proxy/CDN whose hostname differs from the app's own too.
      // Trade-off worth knowing: this trusts the *entire* ngrok-free.app
      // (etc.) domain, which anyone can get a subdomain on — fine for a
      // throwaway demo tunnel, but tighten this to one exact hostname (or
      // drop it) before this is ever anything other than that.
      allowedOrigins:
        process.env.NODE_ENV === "production"
          ? []
          : ["*.ngrok-free.app", "*.ngrok-free.dev", "*.ngrok.io", "*.ngrok.app"],
    },
  },
  // Security audit F3: nothing set these before, so the app had no
  // clickjacking protection, no MIME-sniffing protection, and no CSP at
  // all. `script-src`/`style-src` keep 'unsafe-inline' — this app has no
  // nonce middleware, and Next.js's own hydration bootstrap script and
  // Tailwind's injected styles are both inline; tightening either without
  // that infrastructure would break the app rather than secure it. Every
  // other directive is locked to 'self' or tighter, and framing/MIME-
  // sniffing/HSTS are fully enforced — the meaningful win here is blocking
  // a third-party origin from ever being loaded, framed, or sniffed.
  async headers() {
    // React's development build genuinely calls eval() — it rebuilds
    // component stacks and powers Fast Refresh with it — so a script-src
    // without 'unsafe-eval' breaks hydration in `next dev`: the page
    // renders but no handler ever attaches, which looks exactly like
    // "the buttons don't do anything." Production React never calls
    // eval(), so this stays out of the deployed header.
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
        // Everything except the file-serving route (matched separately
        // below) stays fully denied — no reason any of these pages should
        // ever be framed, by this origin or anyone else's.
        source: "/((?!api/files/).*)",
        headers: [{ key: "X-Frame-Options", value: "DENY" }, ...commonHeaders("frame-ancestors 'none'")],
      },
      {
        // AttachmentTiles previews a PDF in an <iframe> pointed at this
        // route — DENY (and frame-ancestors 'none') blocks framing from
        // *any* origin, including the app's own page embedding its own
        // file, so the preview failed with "refused to connect" even
        // though nothing cross-origin was involved. SAMEORIGIN/'self'
        // keeps every other origin locked out while letting the app frame
        // its own authenticated file route.
        source: "/api/files/:path*",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }, ...commonHeaders("frame-ancestors 'self'")],
      },
    ];
  },
};

export default nextConfig;
