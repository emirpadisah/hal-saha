import { addMinutesToTime, timeToMinutes } from "@/lib/slot";
import type { PitchPriceRule } from "@/types/domain";

export const WEEKDAY_LABELS_TR = [
  "Pazar",
  "Pazartesi",
  "Salı",
  "Çarşamba",
  "Perşembe",
  "Cuma",
  "Cumartesi",
] as const;

function getUtcDayOfWeek(dateIso: string): number {
  const [yearRaw, monthRaw, dayRaw] = dateIso.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);

  if (
    Number.isNaN(year) ||
    Number.isNaN(month) ||
    Number.isNaN(day) ||
    year < 2000 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    throw new Error(`Geçersiz tarih: ${dateIso}`);
  }

  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function getEffectiveHourlyPrice(
  rules: PitchPriceRule[],
  dateIso: string,
  slotStartTime: string,
  fallbackHourlyPrice: number,
): number {
  const dayOfWeek = getUtcDayOfWeek(dateIso);
  const slotStartMinute = timeToMinutes(slotStartTime);

  const matches = rules.filter((rule) => {
    if (rule.day_of_week !== dayOfWeek) return false;

    const ruleStart = timeToMinutes(rule.start_time);
    const ruleEnd = timeToMinutes(rule.end_time);

    return slotStartMinute >= ruleStart && slotStartMinute < ruleEnd;
  });

  if (matches.length === 0) {
    return fallbackHourlyPrice;
  }

  matches.sort((a, b) => {
    const aRange = timeToMinutes(a.end_time) - timeToMinutes(a.start_time);
    const bRange = timeToMinutes(b.end_time) - timeToMinutes(b.start_time);

    if (aRange !== bRange) return aRange - bRange;
    if (a.hourly_price !== b.hourly_price) return b.hourly_price - a.hourly_price;
    return a.created_at < b.created_at ? 1 : -1;
  });

  return matches[0]?.hourly_price ?? fallbackHourlyPrice;
}

export function calculateDynamicReservationTotal(params: {
  dateIso: string;
  startTime: string;
  slotCount: number;
  slotMinutes: number;
  fallbackHourlyPrice: number;
  rules: PitchPriceRule[];
}): number {
  const { dateIso, startTime, slotCount, slotMinutes, fallbackHourlyPrice, rules } = params;

  let total = 0;
  for (let i = 0; i < slotCount; i += 1) {
    const slotStart = addMinutesToTime(startTime, i * slotMinutes);
    const hourly = getEffectiveHourlyPrice(rules, dateIso, slotStart, fallbackHourlyPrice);
    total += Math.round((hourly * slotMinutes) / 60);
  }

  return total;
}

export function hasRuleOverlap(params: {
  existingRules: Array<Pick<PitchPriceRule, "id" | "pitch_id" | "day_of_week" | "start_time" | "end_time">>;
  pitchId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  ignoreRuleId?: string;
}): boolean {
  const { existingRules, pitchId, dayOfWeek, startTime, endTime, ignoreRuleId } = params;
  const newStart = timeToMinutes(startTime);
  const newEnd = timeToMinutes(endTime);

  return existingRules.some((rule) => {
    if (rule.pitch_id !== pitchId) return false;
    if (rule.day_of_week !== dayOfWeek) return false;
    if (ignoreRuleId && rule.id === ignoreRuleId) return false;

    const currentStart = timeToMinutes(rule.start_time);
    const currentEnd = timeToMinutes(rule.end_time);
    return newStart < currentEnd && currentStart < newEnd;
  });
}
