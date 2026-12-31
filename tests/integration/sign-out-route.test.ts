import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/middleware/auth/auth", () => ({ signOut: vi.fn() }));

const { signOut } = await import("@/middleware/auth/auth");
const { POST } = await import("@/app/api/auth/sign-out/route");
const { GET } = await import("@/app/api/auth/branch-mismatch-signout/route");

beforeEach(() => {
  vi.clearAllMocks();
});

function post(site: string) {
  return POST(
    new Request("http://localhost/api/auth/sign-out", {
      method: "POST",
      headers: { "sec-fetch-site": site },
    }),
  );
}

function expectSignedOut(response: Response) {
  expect(signOut).toHaveBeenCalledWith({ redirect: false });
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe("/login");
  expect(response.headers.has("clear-site-data")).toBe(false);
  expect(response.headers.get("cache-control")).toBe("no-store");
}

describe("ending a session", () => {
  it("signs out without a Clear-Site-Data header, which hangs behind the service worker", async () => {
    expectSignedOut(await post("same-origin"));
  });

  it("refuses a sign-out posted from another site", async () => {
    const response = await post("cross-site");

    expect(response.status).toBe(403);
    expect(signOut).not.toHaveBeenCalled();
  });

  it("signs out when a session is ended by the server", async () => {
    expectSignedOut(await GET());
  });
});
