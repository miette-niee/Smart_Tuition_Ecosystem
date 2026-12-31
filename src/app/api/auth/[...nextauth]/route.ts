import { NextResponse, type NextRequest } from "next/server";
import { handlers } from "@/middleware/auth/auth";

const BROWSER_FACING_PATHS = new Set([
  "/api/auth/signin",
  "/api/auth/error",
  "/api/auth/callback/google",
  "/api/auth/callback/microsoft-entra-id",
]);

export async function GET(request: NextRequest): Promise<Response> {
  if (!BROWSER_FACING_PATHS.has(new URL(request.url).pathname)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  return handlers.GET(request);
}
