import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const handler = vi.fn(async () => new Response("handled"));
vi.mock("@/middleware/auth/auth", () => ({ handlers: { GET: handler, POST: handler } }));

const route = await import("@/app/api/auth/[...nextauth]/route");

function get(path: string) {
  return route.GET(new NextRequest(`http://localhost:3100/api/auth/${path}`));
}

beforeEach(() => {
  handler.mockClear();
});

describe("the public Auth.js route", () => {
  it("accepts no POST at all, so a browser cannot rewrite its own session", () => {
    expect(Object.keys(route)).toEqual(["GET"]);
  });

  it.each(["signin", "error?error=AccessDenied", "callback/google?code=x", "callback/microsoft-entra-id?code=x"])(
    "passes %s through",
    async (path) => {
      expect((await get(path)).status).toBe(200);
      expect(handler).toHaveBeenCalledOnce();
    },
  );

  it.each(["session", "csrf", "providers", "signout", "callback/credentials", "%73ession", "Session"])(
    "refuses %s",
    async (path) => {
      expect((await get(path)).status).toBe(404);
      expect(handler).not.toHaveBeenCalled();
    },
  );
});
