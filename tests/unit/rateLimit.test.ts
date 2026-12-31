import { describe, expect, it, vi } from "vitest";

const headerValue = vi.hoisted(() => ({ current: null as string | null }));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(
    headerValue.current === null ? {} : { "x-forwarded-for": headerValue.current },
  ),
}));

const { clientIp } = await import("@/middleware/auth/rateLimit");

describe("clientIp", () => {
  it("takes the rightmost hop — the one the load balancer appended", async () => {
    headerValue.current = "203.0.113.9, 198.51.100.4";
    expect(await clientIp()).toBe("198.51.100.4");
  });

  it("ignores a client-supplied left-hand entry, so the bucket can't be chosen", async () => {
    headerValue.current = "1.1.1.1, 198.51.100.4";
    const first = await clientIp();
    headerValue.current = "2.2.2.2, 198.51.100.4";
    const second = await clientIp();
    expect(first).toBe(second);
  });

  it("uses the only entry when there is a single hop", async () => {
    headerValue.current = "198.51.100.4";
    expect(await clientIp()).toBe("198.51.100.4");
  });

  it("falls back to a constant with no header, as in local dev", async () => {
    headerValue.current = null;
    expect(await clientIp()).toBe("unknown");
  });
});
