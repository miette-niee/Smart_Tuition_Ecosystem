import { vi, type Mock } from "vitest";

const DEFAULT_RESULTS: Record<string, () => unknown> = {
  findMany: () => [],
  groupBy: () => [],
  count: () => 0,
  createMany: () => ({ count: 0 }),
  updateMany: () => ({ count: 0 }),
  deleteMany: () => ({ count: 0 }),
  create: () => ({}),
  update: () => ({}),
  upsert: () => ({}),
};

export function createPrismaMock() {
  const models = new Map<string, Record<string, Mock>>();
  const topLevel = new Map<string, Mock>();

  const client = new Proxy({} as Record<string, unknown>, {
    get(_target, property: string) {
      if (property === "then") return undefined;

      if (property.startsWith("$")) {
        if (!topLevel.has(property)) {
          const fn = vi.fn();
          if (property === "$transaction") {
            fn.mockImplementation((arg: unknown) =>
              typeof arg === "function"
                ? (arg as (tx: unknown) => unknown)(client)
                : Promise.all(arg as unknown[]),
            );
          }
          topLevel.set(property, fn);
        }
        return topLevel.get(property);
      }

      if (!models.has(property)) {
        const methods: Record<string, Mock> = {};
        models.set(
          property,
          new Proxy(methods, {
            get(_t, method: string) {
              if (method === "then") return undefined;
              if (!methods[method]) {
                const fn = vi.fn();
                const fallback = DEFAULT_RESULTS[method];
                if (fallback !== undefined) fn.mockResolvedValue(fallback());
                methods[method] = fn;
              }
              return methods[method];
            },
          }),
        );
      }
      return models.get(property);
    },
  });

  return client;
}

export type PrismaMock = Record<string, Record<string, Mock>> & {
  $transaction: Mock;
};

export function asMock(client: unknown): PrismaMock {
  return client as PrismaMock;
}

export function sessionUser(
  role: "STUDENT" | "TUTOR" | "ADMIN" | "PARENT" | "DRIVER" | "SYSTEM_ADMIN",
  id = "00000000-0000-7000-8000-000000000001",
  {
    mfaVerified = true,
    branchId = "00000000-0000-7000-8000-0000000000b1",
    centreId = "00000000-0000-7000-8000-0000000000c1",
  }: { mfaVerified?: boolean; branchId?: string; centreId?: string } = {},
) {
  return { id, name: "Test User", email: "test@example.com", role, mfaVerified, branchId, centreId };
}
