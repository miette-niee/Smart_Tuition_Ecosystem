import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock } from "../helpers/prismaMock";

vi.mock("next-auth", () => ({ AuthError: class AuthError extends Error {} }));
vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("@/middleware/auth/rateLimit", () => ({
  clientIp: vi.fn().mockResolvedValue("127.0.0.1"),
  isRateLimited: vi.fn().mockResolvedValue(false),
  recordAttempt: vi.fn(),
}));
vi.mock("@/services/notifications/alerts", () => ({ repeatedFailedSignIns: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { registerAction } = await import("@/services/actions/auth");

const db = asMock(prisma);

function form(overrides: Record<string, string> = {}) {
  const data = new FormData();
  const fields = {
    name: "Nur Aisyah",
    email: "Nur@Example.com",
    phone: "0123456789",
    password: "Sufficiently1Long!",
    confirmPassword: "Sufficiently1Long!",
    role: "STUDENT",
    gradeLevelId: "form-5",
    ...overrides,
  };
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  db.user.findUnique.mockResolvedValue(null);
  db.gradeLevel.findFirst.mockResolvedValue({ id: "form-5" });
});

describe("registerAction", () => {
  it("creates the account and its profile as one write", async () => {
    const result = await registerAction(null, form());

    expect(result.ok).toBe(true);
    expect(db.studentProfile.create).not.toHaveBeenCalled();
    expect(db.user.create.mock.calls[0][0].data).toMatchObject({
      email: "nur@example.com",
      status: "PENDING",
      studentProfile: { create: { gradeLevelId: "form-5" } },
    });
  });

  it("refuses a grade level that is not on the books rather than half-registering", async () => {
    db.gradeLevel.findFirst.mockResolvedValue(null);

    const result = await registerAction(null, form({ gradeLevelId: "made-up" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.gradeLevelId).toBeTruthy();
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("attaches the right profile for a non-student role", async () => {
    await registerAction(null, form({ role: "TUTOR", gradeLevelId: "" }));

    expect(db.user.create.mock.calls[0][0].data).toMatchObject({
      tutorProfile: { create: {} },
    });
    expect(db.gradeLevel.findFirst).not.toHaveBeenCalled();
  });

  it("will not let anyone self-register as an admin", async () => {
    const result = await registerAction(null, form({ role: "SYSTEM_ADMIN" }));

    expect(result.ok).toBe(false);
    expect(db.user.create).not.toHaveBeenCalled();
  });
});
