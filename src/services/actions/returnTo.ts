const SAME_ORIGIN_PATH = /^\/(?![/\\])[^\s]*$/;

export function safeReturnTo(value: FormDataEntryValue | null): string | null {
  const path = String(value ?? "").trim();
  return SAME_ORIGIN_PATH.test(path) ? path : null;
}
