export function formatTry(value: number): string {
  return new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY",
    maximumFractionDigits: 0,
  }).format(value);
}

export function normalizeMoney(value: string | number): number {
  if (typeof value === "number") {
    return Math.max(0, Math.trunc(value));
  }

  const clean = value.replace(/[^0-9]/g, "");
  if (!clean) return 0;
  return Math.max(0, parseInt(clean, 10));
}
