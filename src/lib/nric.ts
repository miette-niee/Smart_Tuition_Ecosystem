export interface NricFacts {
  dateOfBirth: string;
  genderCode: "MALE" | "FEMALE";
}

export function normaliseNric(value: string): string {
  return value.replace(/\D/g, "");
}

export function readNric(value: string, now: Date = new Date()): NricFacts | null {
  const digits = normaliseNric(value);
  if (digits.length !== 12) return null;

  const yy = Number(digits.slice(0, 2));
  const mm = Number(digits.slice(2, 4));
  const dd = Number(digits.slice(4, 6));

  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;

  const currentYear = now.getUTCFullYear();
  const currentTwoDigit = currentYear % 100;
  const century = yy <= currentTwoDigit ? Math.floor(currentYear / 100) : Math.floor(currentYear / 100) - 1;
  const year = century * 100 + yy;

  const date = new Date(Date.UTC(year, mm - 1, dd));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== mm - 1 ||
    date.getUTCDate() !== dd
  ) {
    return null;
  }

  return {
    dateOfBirth: `${year}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`,
    genderCode: Number(digits[11]) % 2 === 1 ? "MALE" : "FEMALE",
  };
}
