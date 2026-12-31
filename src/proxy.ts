import NextAuth from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig } from "@/middleware/auth/config";

const { auth } = NextAuth(authConfig);

const ROLE_PREFIX: Record<string, string> = {
  STUDENT: "/student",
  TUTOR: "/tutor",
  ADMIN: "/admin",
  PARENT: "/parent",
  DRIVER: "/driver",
  SYSTEM_ADMIN: "/admin",
};

const PUBLIC_PATHS = ["/login", "/register", "/forgot-password"];
const ALWAYS_PUBLIC_PATHS = ["/verify"];
const MFA_PATH = "/login/mfa";
const CHANGE_PASSWORD_PATH = "/login/change-password";
const SETUP_MFA_PATH = "/login/setup-mfa";

function postLoginTarget(user: { role: string; mustChangePassword: boolean; mfaVerified: boolean }) {
  if (user.mustChangePassword) return CHANGE_PASSWORD_PATH;
  if (!user.mfaVerified) return MFA_PATH;
  return ROLE_PREFIX[user.role] ?? "/";
}

const SESSION_COOKIE_NAMES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];
function hadSessionCookie(request: NextRequest) {
  return SESSION_COOKIE_NAMES.some((name) => request.cookies.has(name));
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DNS_LABEL_PATTERN = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i;

function hasPlausibleBranchHost(request: NextRequest): boolean {
  const host = request.headers.get("host") ?? "";
  const label = host.split(":")[0]?.split(".")[0] ?? "";
  return DNS_LABEL_PATTERN.test(label);
}

export default auth((request) => {
  if (!hasPlausibleBranchHost(request)) {
    return new NextResponse("Not found.", { status: 404 });
  }

  const { pathname } = request.nextUrl;
  const candidate = request.auth?.user;
  const user =
    candidate && UUID_PATTERN.test(candidate.id ?? "") ? candidate : undefined;

  if (pathname === CHANGE_PASSWORD_PATH) {
    if (!user) return NextResponse.redirect(new URL("/login", request.nextUrl));
    if (!user.mustChangePassword) {
      return NextResponse.redirect(new URL(postLoginTarget(user), request.nextUrl));
    }
    return NextResponse.next();
  }

  if (pathname === MFA_PATH) {
    if (!user) return NextResponse.redirect(new URL("/login", request.nextUrl));
    if (user.mustChangePassword) {
      return NextResponse.redirect(new URL(CHANGE_PASSWORD_PATH, request.nextUrl));
    }
    if (user.mfaVerified) {
      return NextResponse.redirect(new URL(ROLE_PREFIX[user.role] ?? "/", request.nextUrl));
    }
    return NextResponse.next();
  }

  if (pathname === SETUP_MFA_PATH) {
    if (!user) return NextResponse.redirect(new URL("/login", request.nextUrl));
    if (user.mustChangePassword) {
      return NextResponse.redirect(new URL(CHANGE_PASSWORD_PATH, request.nextUrl));
    }
    return NextResponse.next();
  }

  if (ALWAYS_PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.some((path) => pathname.startsWith(path))) {
    if (user) {
      return NextResponse.redirect(new URL(postLoginTarget(user), request.nextUrl));
    }
    return NextResponse.next();
  }

  if (!user) {
    const loginUrl = new URL("/login", request.nextUrl);
    loginUrl.searchParams.set("next", pathname);
    if (hadSessionCookie(request)) {
      loginUrl.searchParams.set("reason", "expired");
    }
    return NextResponse.redirect(loginUrl);
  }

  if (user.mustChangePassword) {
    return NextResponse.redirect(new URL(CHANGE_PASSWORD_PATH, request.nextUrl));
  }

  if (!user.mfaVerified) {
    return NextResponse.redirect(new URL(MFA_PATH, request.nextUrl));
  }

  const ownPrefix = ROLE_PREFIX[user.role];
  const inSomeoneElsesSection = Object.values(ROLE_PREFIX).some(
    (prefix) => pathname.startsWith(prefix) && prefix !== ownPrefix,
  );
  if (inSomeoneElsesSection) {
    return NextResponse.redirect(new URL("/access-denied", request.nextUrl));
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL(ownPrefix, request.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sw.js|offline.html|manifest.webmanifest|signboard/|road-line/|.*\\.png$).*)",
  ],
};
