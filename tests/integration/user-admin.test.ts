import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
}));
vi.mock("bcryptjs", () => ({
  default: { hash: vi.fn(async () => "hashed") },
}));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { redirect } = await import("next/navigation");
const { createUser } = await import("@/services/actions/user-admin");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

const VALID = {
  role: "STUDENT",
  name: "Nur Aisyah Binti Kamal",
  email: "Nur.Aisyah@Example.com",
  phone: "012-345 6789",
  password: "temporary123",
  gradeLevelId: "grade-3",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("SYSTEM_ADMIN") } as never);
  db.user.findFirst.mockResolvedValue(null);
  db.user.create.mockResolvedValue({ id: "user-1" });
  db.studentProfile.create.mockResolvedValue({});
});

async function run(fields: Record<string, string>) {
  try {
    return await createUser(null, form(fields));
  } catch (error) {
    if ((error as Error).message === "NEXT_REDIRECT") return { ok: true } as const;
    throw error;
  }
}

describe("createUser", () => {
  it("creates an active account and its role profile", async () => {
    const result = await run(VALID);

    expect(result.ok).toBe(true);
    const data = db.user.create.mock.calls[0][0].data;
    expect(data.status).toBe("ACTIVE");
    expect(data.email).toBe("nur.aisyah@example.com");
    expect(data.passwordHash).toBe("hashed");
    expect(db.studentProfile.create).toHaveBeenCalledOnce();
    expect(redirect).toHaveBeenCalledWith("/admin/users");
  });

  it("is system-admin-only", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await run(VALID);

    expect(result.ok).toBe(false);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("a plain front-desk Admin can create users too", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);

    const result = await run(VALID);

    expect(result.ok).toBe(true);
    expect(db.user.create).toHaveBeenCalledOnce();
  });

  it("refuses a student with no year group", async () => {
    const result = await run({ ...VALID, gradeLevelId: "" });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.gradeLevelId).toBeTruthy();
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("rejects a short password", async () => {
    const result = await run({ ...VALID, password: "short" });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.password).toBeTruthy();
  });

  it("rejects an NRIC that is not 12 digits", async () => {
    const result = await run({ ...VALID, icNumber: "12345" });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.icNumber).toBeTruthy();
  });

  it("strips dashes from an NRIC before storing it", async () => {
    await run({ ...VALID, icNumber: "050812-10-1234" });

    expect(db.user.create.mock.calls[0][0].data.icNumber).toBe("050812101234");
  });

  it("says which field clashed when the email is taken", async () => {
    db.user.findFirst.mockResolvedValue({
      email: "nur.aisyah@example.com",
      icNumber: null,
    });

    const result = await run(VALID);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.email).toBeTruthy();
  });

  it("says which field clashed when the NRIC is taken", async () => {
    db.user.findFirst.mockResolvedValue({
      email: "someone.else@example.com",
      icNumber: "050812101234",
    });

    const result = await run({ ...VALID, icNumber: "050812101234" });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.icNumber).toBeTruthy();
  });

  it("creates a driver profile with bank details, leaving the seat count to the schema default", async () => {
    db.driverProfile.create.mockResolvedValue({});
    db.employmentProfile.create.mockResolvedValue({});

    await run({
      role: "DRIVER",
      name: "Kamal Bin Yusof",
      email: "kamal@example.com",
      phone: "0123456789",
      password: "temporary123",
      bankBeneficiaryName: "Kamal Bin Yusof",
      bankName: "Maybank",
      bankAccountNumber: "1234567890",
    });

    const driverData = db.driverProfile.create.mock.calls[0][0].data;
    expect(driverData.vehicleSeats).toBeUndefined();

    const employmentData = db.employmentProfile.create.mock.calls[0][0].data;
    expect(employmentData.bankBeneficiaryName).toBe("Kamal Bin Yusof");
    expect(employmentData.bankName).toBe("Maybank");
    expect(employmentData.bankAccountNumber).toBe("1234567890");
  });

  it("creates a System Admin with an admin profile, same as Center Staff", async () => {
    db.employmentProfile.create.mockResolvedValue({});

    await run({
      role: "SYSTEM_ADMIN",
      name: "Wei Jian Lim",
      email: "sysadmin2@example.com",
      phone: "0123456789",
      password: "temporary123",
      jobTitle: "System Administrator",
      department: "IT",
    });

    const data = db.employmentProfile.create.mock.calls[0][0].data;
    expect(data.jobTitle).toBe("System Administrator");
    expect(data.department).toBe("IT");
  });

  it("saves the hourly rate and drops the monthly salary for a Part Time tutor", async () => {
    db.tutorProfile.create.mockResolvedValue({});
    db.employmentProfile.create.mockResolvedValue({});
    db.employmentType.upsert.mockImplementation(
      async ({ where }: { where: { code: string } }) => ({
        id: `et-${where.code}`,
        isSalaried: where.code === "FULL_TIME",
      }),
    );

    await run({
      role: "TUTOR",
      name: "Mei Ling Tan",
      email: "mei@example.com",
      phone: "0123456789",
      password: "temporary123",
      employmentType: "PART_TIME",
      hourlyRate: "75",
      monthlySalary: "3000",
    });

    expect(db.employmentType.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { code: "PART_TIME" } }),
    );
    const data = db.employmentProfile.create.mock.calls[0][0].data;
    expect(data.employmentTypeId).toBe("et-PART_TIME");
    expect(data.hourlyRate).toBe(75);
    expect(data.monthlySalary).toBeNull();
  });

  it("saves the monthly salary and drops the hourly rate for a Full Time tutor", async () => {
    db.tutorProfile.create.mockResolvedValue({});
    db.employmentProfile.create.mockResolvedValue({});
    db.employmentType.upsert.mockImplementation(
      async ({ where }: { where: { code: string } }) => ({
        id: `et-${where.code}`,
        isSalaried: where.code === "FULL_TIME",
      }),
    );

    await run({
      role: "TUTOR",
      name: "Rajesh Kumar",
      email: "rajesh@example.com",
      phone: "0123456789",
      password: "temporary123",
      employmentType: "FULL_TIME",
      hourlyRate: "75",
      monthlySalary: "3000",
    });

    expect(db.employmentType.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { code: "FULL_TIME" } }),
    );
    const data = db.employmentProfile.create.mock.calls[0][0].data;
    expect(data.employmentTypeId).toBe("et-FULL_TIME");
    expect(data.hourlyRate).toBeNull();
    expect(data.monthlySalary).toBe(3000);
  });

  it("rejects an unknown role rather than creating a profile-less user", async () => {
    const result = await run({ ...VALID, role: "SUPERUSER" });

    expect(result.ok).toBe(false);
    expect(db.user.create).not.toHaveBeenCalled();
  });

  describe("embedded guardian creation", () => {
    beforeEach(() => {
      db.studentProfile.create.mockResolvedValue({ id: "student-1" });
    });

    it("creates a new guardian account with the same temp password and links it", async () => {
      db.parentProfile.create.mockResolvedValue({ id: "parent-1" });

      const result = await run({
        ...VALID,
        "newGuardianName-g1": "Aminah Binti Zaki",
        "newGuardianEmail-g1": "aminah@example.com",
        "newGuardianPhone-g1": "012-999 8888",
        "newGuardianRelationshipId-g1": "rel-mother",
        "newGuardianIsEmergencyContact-g1": "on",
      });

      expect(result.ok).toBe(true);
      const parentData = db.parentProfile.create.mock.calls[0][0].data;
      expect(parentData.user.create).toMatchObject({
        email: "aminah@example.com",
        name: "Aminah Binti Zaki",
        role: "PARENT",
        status: "ACTIVE",
        passwordHash: "hashed",
      });
      const linkData = db.parentStudentLink.upsert.mock.calls[0][0];
      expect(linkData.create).toMatchObject({
        parentId: "parent-1",
        studentId: "student-1",
        relationshipTypeId: "rel-mother",
        isEmergencyContact: true,
      });
    });

    it("leaves a guardian off the emergency list when the box is unticked", async () => {
      db.parentProfile.create.mockResolvedValue({ id: "parent-1" });

      const result = await run({
        ...VALID,
        "newGuardianName-g1": "Aminah Binti Zaki",
        "newGuardianEmail-g1": "aminah@example.com",
        "newGuardianPhone-g1": "012-999 8888",
        "newGuardianRelationshipId-g1": "rel-mother",
      });

      expect(result.ok).toBe(true);
      const linkData = db.parentStudentLink.upsert.mock.calls[0][0];
      expect(linkData.create.isEmergencyContact).toBe(false);
      expect(linkData.update.isEmergencyContact).toBe(false);
    });

    it("links to the existing guardian account instead of duplicating it", async () => {
      db.user.findMany.mockResolvedValue([
        {
          id: "user-parent-1",
          email: "existing.parent@example.com",
          role: "PARENT",
          parentProfile: { id: "parent-existing" },
        },
      ]);

      const result = await run({
        ...VALID,
        "newGuardianName-g1": "Existing Parent",
        "newGuardianEmail-g1": "existing.parent@example.com",
        "newGuardianPhone-g1": "0129998888",
        "newGuardianRelationshipId-g1": "rel-father",
      });

      expect(result.ok).toBe(true);
      expect(db.parentProfile.create).not.toHaveBeenCalled();
      const linkData = db.parentStudentLink.upsert.mock.calls[0][0];
      expect(linkData.create.parentId).toBe("parent-existing");
    });

    it("refuses a guardian email that already belongs to a non-guardian account", async () => {
      db.user.findMany.mockResolvedValue([
        { id: "user-x", email: "taken@example.com", role: "TUTOR", parentProfile: null },
      ]);

      const result = await run({
        ...VALID,
        "newGuardianName-g1": "Someone",
        "newGuardianEmail-g1": "taken@example.com",
        "newGuardianRelationshipId-g1": "rel-father",
      });

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.fieldErrors?.["newGuardianEmail-g1"]).toBeTruthy();
      }
      expect(db.user.create).not.toHaveBeenCalled();
    });
  });
});

describe("createUser medical details", () => {
  it("saves them for a student", async () => {
    const result = await run({
      ...VALID,
      allergies: "Peanuts",
      medicalNotes: "Mild asthma",
    });

    expect(result.ok).toBe(true);
    expect(db.personMedicalProfile.create).toHaveBeenCalled();
  });

  it("ignores them for a tutor", async () => {
    db.tutorProfile.create.mockResolvedValue({});
    db.employmentProfile.create.mockResolvedValue({});

    const result = await run({ ...VALID, role: "TUTOR", allergies: "Peanuts" });

    expect(result.ok).toBe(true);
    expect(db.personMedicalProfile.create).not.toHaveBeenCalled();
  });
});

describe("createUser input caps", () => {
  it("refuses more emergency contacts than the cap allows", async () => {
    const data = form({ ...VALID, role: "TUTOR" });
    for (let index = 0; index < 11; index++) {
      data.append(`emergencyContactName-${index}`, `Contact ${index}`);
    }

    const result = await createUser(null, data);

    expect(result.ok).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuses more guardians than the cap allows", async () => {
    const data = form(VALID);
    for (let index = 0; index < 11; index++) {
      data.append(`newGuardianName-${index}`, `Guardian ${index}`);
    }

    const result = await createUser(null, data);

    expect(result.ok).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("createUser privilege boundary", () => {
  it("lets a system admin create another system admin", async () => {
    const result = await run({ ...VALID, role: "SYSTEM_ADMIN", gradeLevelId: "" });

    expect(result.ok).toBe(true);
    expect(db.user.create.mock.calls[0][0].data.role).toBe("SYSTEM_ADMIN");
  });

  it("refuses to let a centre admin create a system admin", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);

    const result = await run({ ...VALID, role: "SYSTEM_ADMIN", gradeLevelId: "" });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.role).toBeTruthy();
    expect(db.user.create).not.toHaveBeenCalled();
  });

  it("still lets a centre admin create ordinary accounts", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);

    const result = await run(VALID);

    expect(result.ok).toBe(true);
    expect(db.user.create.mock.calls[0][0].data.role).toBe("STUDENT");
  });
});
