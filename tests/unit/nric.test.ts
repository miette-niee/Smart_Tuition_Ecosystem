import { describe, expect, it } from "vitest";
import { normaliseNric, readNric } from "@/lib/nric";

const NOW = new Date("2026-08-02T00:00:00Z");

describe("normaliseNric", () => {
  it("keeps only the digits, so a dashed IC pastes cleanly", () => {
    expect(normaliseNric("050812-10-1234")).toBe("050812101234");
    expect(normaliseNric(" 98 01 01 08 5678 ")).toBe("980101085678");
  });
});

describe("readNric", () => {
  it("reads the date of birth out of the first six digits", () => {
    expect(readNric("050812101234", NOW)?.dateOfBirth).toBe("2005-08-12");
  });

  it("treats an odd last digit as male and an even one as female", () => {
    expect(readNric("050812101233", NOW)?.genderCode).toBe("MALE");
    expect(readNric("050812101234", NOW)?.genderCode).toBe("FEMALE");
  });

  it("puts a year that has not happened yet in the previous century", () => {
    expect(readNric("980101085678", NOW)?.dateOfBirth).toBe("1998-01-01");
    expect(readNric("050101085678", NOW)?.dateOfBirth).toBe("2005-01-01");
    expect(readNric("260101085678", NOW)?.dateOfBirth).toBe("2026-01-01");
    expect(readNric("270101085678", NOW)?.dateOfBirth).toBe("1927-01-01");
  });

  it("refuses anything that is not twelve digits", () => {
    expect(readNric("0508121012", NOW)).toBeNull();
    expect(readNric("0508121012345", NOW)).toBeNull();
    expect(readNric("", NOW)).toBeNull();
  });

  it("refuses a date that does not exist", () => {
    expect(readNric("050231101234", NOW)).toBeNull();
    expect(readNric("051301101234", NOW)).toBeNull();
    expect(readNric("050800101234", NOW)).toBeNull();
  });

  it("accepts a leap day in a leap year and rejects it otherwise", () => {
    expect(readNric("040229101234", NOW)?.dateOfBirth).toBe("2004-02-29");
    expect(readNric("050229101234", NOW)).toBeNull();
  });
});
