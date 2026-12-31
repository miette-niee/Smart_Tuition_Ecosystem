const ALLOWED_KEYS = new Set([
  "Backspace",
  "Delete",
  "Tab",
  "Escape",
  "Enter",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Home",
  "End",
]);

export function blockNonDecimalKey(event: React.KeyboardEvent<HTMLInputElement>) {
  if (event.metaKey || event.ctrlKey || ALLOWED_KEYS.has(event.key)) return;
  if (event.key === ".") {
    if (event.currentTarget.value.includes(".")) event.preventDefault();
    return;
  }
  if (!/^[0-9]$/.test(event.key)) event.preventDefault();
}

export function sanitizeDecimalInput(event: React.FormEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const cleaned = input.value.replace(/[^0-9.]/g, "");
  const firstDot = cleaned.indexOf(".");
  input.value =
    firstDot === -1 ? cleaned : cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "");
}
