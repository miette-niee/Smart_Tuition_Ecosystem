export function computeRequiredFieldErrors(
  form: HTMLFormElement,
  requiredFields: Record<string, string>,
): Record<string, string> {
  const data = new FormData(form);
  const errors: Record<string, string> = {};
  for (const [name, label] of Object.entries(requiredFields)) {
    const value = String(data.get(name) ?? "").trim();
    if (!value) errors[name] = `Fill in ${label}.`;
  }
  return errors;
}
