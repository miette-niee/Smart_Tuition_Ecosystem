
function blankToNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

export function parseEmergencyContactRows(formData: FormData) {
  const ids = new Set<string>();
  for (const key of formData.keys()) {
    const match = key.match(/^emergencyContactName-(.+)$/);
    if (match) ids.add(match[1]);
  }
  return [...ids]
    .map((id) => ({
      id,
      name: text(formData, `emergencyContactName-${id}`),
      phone: text(formData, `emergencyContactPhone-${id}`),
      email: text(formData, `emergencyContactEmail-${id}`).toLowerCase(),
      addressLine1: text(formData, `emergencyContactAddressLine1-${id}`),
      addressLine2: text(formData, `emergencyContactAddressLine2-${id}`),
      city: text(formData, `emergencyContactCity-${id}`),
      state: text(formData, `emergencyContactState-${id}`),
      postcode: text(formData, `emergencyContactPostcode-${id}`),
    }))
    .filter((row) => row.name || row.phone || row.email);
}

export function emergencyContactWriteData(
  rows: ReturnType<typeof parseEmergencyContactRows>,
  userId: string,
) {
  return rows.map((row, index) => ({
    userId,
    name: row.name,
    phone: blankToNull(row.phone),
    email: blankToNull(row.email),
    addressLine1: blankToNull(row.addressLine1),
    addressLine2: blankToNull(row.addressLine2),
    city: blankToNull(row.city),
    state: blankToNull(row.state),
    postcode: blankToNull(row.postcode),
    isPrimary: index === 0,
    sortOrder: index,
  }));
}
