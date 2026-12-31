import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { addGuardian, updateProfileInfo } = await import("@/services/actions/settings");

const db = asMock(prisma);

const BASE = {
  name: "Aina Binti Roslan",
  email: "aina@example.com",
  phone: "012-345 6789",
  icNumber: "050812101234",
};

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ ...BASE, ...fields })) {
    data.append(key, value);
  }
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);
  db.user.findFirst.mockResolvedValue(null);
  db.gender.findFirst.mockResolvedValue({ id: "gender-1" });
  db.user.update.mockResolvedValue({});
  db.personMedicalProfile.upsert.mockResolvedValue({});
  db.tutorProfile.update.mockResolvedValue({});
  db.employmentProfile.findUnique.mockResolvedValue(null);
  db.employmentProfile.upsert.mockResolvedValue({});
  db.emergencyContact.deleteMany.mockResolvedValue({});
  db.emergencyContact.createMany.mockResolvedValue({});
  db.employmentType.upsert.mockResolvedValue({ id: "type-1", isSalaried: true });
  db.auditLog.create.mockResolvedValue({});
});

describe("updateProfileInfo", () => {
  it("saves nothing at all when an emergency contact is rejected", async () => {
    const result = await updateProfileInfo(
      null,
      form({
        name: "Renamed Person",
        "emergencyContactName-a": "X",
        "emergencyContactPhone-a": "011-2222222",
      }),
    );

    expect(result.ok).toBe(false);
    expect(db.user.update).not.toHaveBeenCalled();
    expect(db.tutorProfile.update).not.toHaveBeenCalled();
    expect(db.employmentProfile.upsert).not.toHaveBeenCalled();
  });

  it("rejects a malformed emergency contact email before writing anything", async () => {
    const result = await updateProfileInfo(
      null,
      form({
        "emergencyContactName-a": "Roslan Bin Ahmad",
        "emergencyContactEmail-a": "not-an-email",
      }),
    );

    expect(result.ok).toBe(false);
    expect(db.user.update).not.toHaveBeenCalled();
  });

  it("replaces every emergency contact row the form posted", async () => {
    const result = await updateProfileInfo(
      null,
      form({
        "emergencyContactName-a": "Roslan Bin Ahmad",
        "emergencyContactPhone-a": "011-2222222",
        "emergencyContactEmail-a": "Roslan@Example.com",
        "emergencyContactName-b": "Siti Binti Yusof",
        "emergencyContactPhone-b": "011-3333333",
      }),
    );

    expect(result.ok).toBe(true);
    expect(db.emergencyContact.deleteMany).toHaveBeenCalled();
    const rows = db.emergencyContact.createMany.mock.calls[0][0].data;
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      name: "Roslan Bin Ahmad",
      email: "roslan@example.com",
      isPrimary: true,
      sortOrder: 0,
    });
    expect(rows[1]).toMatchObject({ name: "Siti Binti Yusof", isPrimary: false, sortOrder: 1 });
  });

  it("refuses more emergency contacts than the cap allows", async () => {
    const rows: Record<string, string> = {};
    for (let index = 0; index < 11; index++) {
      rows[`emergencyContactName-${index}`] = `Contact ${index}`;
    }

    const result = await updateProfileInfo(null, form(rows));

    expect(result.ok).toBe(false);
    expect(db.emergencyContact.createMany).not.toHaveBeenCalled();
  });

  it("ignores pay and job title posted by the person themselves", async () => {
    const result = await updateProfileInfo(
      null,
      form({
        jobTitle: "Chief Executive",
        department: "Everything",
        employmentType: "FULL_TIME",
        monthlySalary: "999999",
        hourlyRate: "9999",
      }),
    );

    expect(result.ok).toBe(true);
    const data = db.employmentProfile.upsert.mock.calls[0][0].create;
    expect(data).not.toHaveProperty("monthlySalary");
    expect(data).not.toHaveProperty("hourlyRate");
    expect(data).not.toHaveProperty("jobTitle");
    expect(data).not.toHaveProperty("employmentTypeId");
  });

  it("ignores medical details posted by a tutor", async () => {
    const result = await updateProfileInfo(
      null,
      form({ allergies: "Peanuts", medicalNotes: "Mild asthma" }),
    );

    expect(result.ok).toBe(true);
    expect(db.personMedicalProfile.upsert).not.toHaveBeenCalled();
  });

  it("saves medical details for a student", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.update.mockResolvedValue({});

    const result = await updateProfileInfo(
      null,
      form({ allergies: "Peanuts", medicalNotes: "Mild asthma" }),
    );

    expect(result.ok).toBe(true);
    expect(db.personMedicalProfile.upsert).toHaveBeenCalled();
  });

  it("leaves a student's guardian links alone instead of writing own contacts", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.update.mockResolvedValue({});

    const result = await updateProfileInfo(
      null,
      form({
        "emergencyContactName-a": "Someone Injected",
        "emergencyContactPhone-a": "011-2222222",
      }),
    );

    expect(result.ok).toBe(true);
    expect(db.emergencyContact.deleteMany).not.toHaveBeenCalled();
    expect(db.emergencyContact.createMany).not.toHaveBeenCalled();
  });

  it("rejects a contact row with an invalid email", async () => {
    const result = await updateProfileInfo(
      null,
      form({
        "emergencyContactName-a": "Roslan Bin Ahmad",
        "emergencyContactEmail-a": "not-an-email",
      }),
    );

    expect(result.ok).toBe(false);
    expect(db.emergencyContact.createMany).not.toHaveBeenCalled();
  });

  it("saves the statutory numbers the person may edit", async () => {
    const result = await updateProfileInfo(
      null,
      form({ epfNumber: "EPF123", socsoNumber: "SOC123", tinNumber: "TIN123" }),
    );

    expect(result.ok).toBe(true);
    const data = db.employmentProfile.upsert.mock.calls[0][0].create;
    expect(data).toMatchObject({
      epfNumber: "EPF123",
      socsoNumber: "SOC123",
      tinNumber: "TIN123",
    });
  });

  it("logs a bank change for the admin trail", async () => {
    db.employmentProfile.findUnique.mockResolvedValue({
      bankBeneficiaryName: "Aina Binti Roslan",
      bankName: "Maybank",
      bankAccountNumber: "1234569697",
    });

    await updateProfileInfo(null, form({ bankAccountNumber: "1234561012" }));

    const entry = db.auditLog.create.mock.calls[0][0].data;
    expect(entry.before.bankAccountNumber).toBe("****9697");
    expect(entry.after.bankAccountNumber).toBe("****1012");
  });
});

describe("addGuardian", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.user.findFirst.mockResolvedValue(null);
    db.parentProfile.create.mockResolvedValue({ id: "parent-1" });
    db.parentStudentLink.create.mockResolvedValue({});
  });

  function guardianForm(extra: Record<string, string> = {}) {
    const data = new FormData();
    const fields = {
      name: "Roslan Bin Ahmad",
      email: "roslan@example.com",
      phone: "012-345 6789",
      relationshipTypeId: "rel-father",
      ...extra,
    };
    for (const [key, value] of Object.entries(fields)) data.append(key, value);
    return data;
  }

  it("marks the guardian as an emergency contact when the box is ticked", async () => {
    const result = await addGuardian(null, guardianForm({ isEmergencyContact: "on" }));

    expect(result.ok).toBe(true);
    expect(db.parentStudentLink.create.mock.calls[0][0].data).toMatchObject({
      studentId: "student-1",
      relationshipTypeId: "rel-father",
      isEmergencyContact: true,
    });
  });

  it("leaves the flag off when the box is unticked", async () => {
    const result = await addGuardian(null, guardianForm());

    expect(result.ok).toBe(true);
    expect(db.parentStudentLink.create.mock.calls[0][0].data.isEmergencyContact).toBe(
      false,
    );
  });
});
