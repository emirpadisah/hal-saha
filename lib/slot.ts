export function timeToMinutes(value: string): number {
  const [hourRaw, minuteRaw] = value.split(":");
  const hour = Number(hourRaw);
  const minute = Number(minuteRaw);

  if (
    Number.isNaN(hour) ||
    Number.isNaN(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    throw new Error(`Geçersiz saat: ${value}`);
  }

  return hour * 60 + minute;
}

export function minutesToTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hour = Math.floor(normalized / 60)
    .toString()
    .padStart(2, "0");
  const minute = (normalized % 60).toString().padStart(2, "0");
  return `${hour}:${minute}`;
}

export function addMinutesToTime(time: string, minutes: number): string {
  return minutesToTime(timeToMinutes(time) + minutes);
}

export function generateSlots(
  openingTime: string,
  closingTime: string,
  slotMinutes: number,
): string[] {
  const open = timeToMinutes(openingTime);
  const close = timeToMinutes(closingTime);
  const slots: string[] = [];

  for (let cursor = open; cursor + slotMinutes <= close; cursor += slotMinutes) {
    slots.push(minutesToTime(cursor));
  }

  return slots;
}

export function generateSlotBlock(
  startTime: string,
  slotCount: number,
  slotMinutes: number,
): string[] {
  return Array.from({ length: slotCount }, (_, index) =>
    addMinutesToTime(startTime, index * slotMinutes),
  );
}

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayInIstanbul(): string {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return formatted;
}
