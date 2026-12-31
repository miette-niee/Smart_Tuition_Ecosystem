export const NEVER_SERVED = ["passwordHash", "totpSecret", "recoveryCodeHash", "resetTokenHash"];

export const OTHER_PEOPLES_BUSINESS = [
  "icNumber",
  "addressLine1",
  "addressLine2",
  "postcode",
  "dateOfBirth",
  "bankAccountNumber",
  "epfNumber",
  "socsoNumber",
  "tinNumber",
  "baseSalary",
  "hourlyRate",
];

const SELF_SERVICE = /\/settings\/profile$/;

const BCRYPT_HASH = /\$2[aby]\$\d{2}\$/;

function fieldPresent(html, field) {
  return new RegExp(`\\\\?"${field}\\\\?"\\s*:`).test(html);
}

export function bannedFieldsFor(route) {
  return SELF_SERVICE.test(route)
    ? NEVER_SERVED
    : [...NEVER_SERVED, ...OTHER_PEOPLES_BUSINESS];
}

export function sensitiveFieldsIn(html, route) {
  const found = bannedFieldsFor(route).filter((field) => fieldPresent(html, field));
  if (BCRYPT_HASH.test(html)) found.push("bcrypt hash");
  return found;
}
