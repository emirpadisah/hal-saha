import { addMinutesToTime, timeToMinutes } from "@/lib/slot";

export function toCsvValue(value: unknown): string {
  if (value === null || value === undefined) return "";

  const raw = String(value);
  const escaped = raw.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildCsv<T extends object>(
  rows: T[],
  headers: Array<{ key: keyof T; label: string }>,
  delimiter = ";",
): string {
  const head = headers.map((h) => toCsvValue(h.label)).join(delimiter);
  const body = rows
    .map((row) =>
      headers
        .map((header) => toCsvValue(row[header.key]))
        .join(delimiter),
    )
    .join("\n");

  return `\uFEFF${head}\n${body}`;
}

export function computeBlockEndTime(
  startTime: string,
  slotCount: number,
  slotMinutes: number,
): string {
  const duration = slotCount * slotMinutes;
  return addMinutesToTime(startTime, duration);
}

export function isWithinRange(
  startTime: string,
  endTime: string,
  opening: string,
  closing: string,
): boolean {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  const open = timeToMinutes(opening);
  const close = timeToMinutes(closing);
  return start >= open && end <= close;
}
