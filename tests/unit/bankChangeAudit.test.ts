import { describe, expect, it } from "vitest";
import { profileInfoSchema } from "@/models/validation/schemas";

const BASE = { name: "Mei Ling", email: "mei@tuition.test" };

describe("profile bank details validation", () => {
  it("accepts a plain digit account number", () => {
    const parsed = profileInfoSchema.safeParse({ ...BASE, bankAccountNumber: "1234567890" });
    expect(parsed.success).toBe(true);
  });

  it("accepts an empty account number so the field stays optional", () => {
    const parsed = profileInfoSchema.safeParse({ ...BASE, bankAccountNumber: "" });
    expect(parsed.success).toBe(true);
  });

  it("rejects an account number containing letters", () => {
    const parsed = profileInfoSchema.safeParse({ ...BASE, bankAccountNumber: "12AB567890" });
    expect(parsed.success).toBe(false);
  });

  it("rejects an account number that is too short", () => {
    const parsed = profileInfoSchema.safeParse({ ...BASE, bankAccountNumber: "12345" });
    expect(parsed.success).toBe(false);
  });

  it("accepts the staff and licence fields", () => {
    const parsed = profileInfoSchema.safeParse({
      ...BASE,
      jobTitle: "Center Manager",
      department: "Operations",
      licenseNumber: "D1234567",
      licenseExpiry: "2027-01-31",
    });
    expect(parsed.success).toBe(true);
  });
});
