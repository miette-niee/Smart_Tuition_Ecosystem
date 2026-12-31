const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function computeLateFee(
  dueDate: Date,
  status: string,
  perDay: number,
  now: Date = new Date(),
): { days: number; amount: number } {
  if (status !== "OVERDUE" || perDay <= 0) return { days: 0, amount: 0 };

  const days = Math.floor((now.getTime() - dueDate.getTime()) / MS_PER_DAY);
  if (days <= 0) return { days: 0, amount: 0 };

  return { days, amount: days * perDay };
}
