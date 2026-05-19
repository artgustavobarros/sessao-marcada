import type { EventDateTimeOption, EventResult } from "@/lib/api";

const MONTHS_SHORT = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];
const MONTHS_LONG = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const DAYS_SHORT = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export function fmtDate(dateStr: string): string {
  const [, m, d] = dateStr.split("-").map(Number);
  return `${d} ${MONTHS_SHORT[m - 1]}`;
}

export function fmtDateFull(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dow = new Date(y, m - 1, d).getDay();
  return `${DAYS_SHORT[dow]}, ${d} de ${MONTHS_LONG[m - 1]}`;
}

export function getDatesInRange(start: string, end: string): string[] {
  const dates: string[] = [];
  const cur = new Date(`${start}T00:00:00`);
  const endD = new Date(`${end}T00:00:00`);
  while (cur <= endD) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setDate(cur.getDate() + 1);
  }
  return dates;
}

export interface EventDateOptionGroup {
  date: string;
  hours: number[];
}

const ISO_HOUR_PATTERN = /T(\d{2}):/;

export function toApiDateTime(dateStr: string, hour = "00"): string {
  return `${dateStr}T${hour}:00:00+00:00`;
}

export function fmtHour(isoDatetime: string): string {
  const match = isoDatetime.match(ISO_HOUR_PATTERN);
  return match ? `${match[1]}:00` : "00:00";
}

export function parseIsoHour(isoDatetime: string): number {
  const match = isoDatetime.match(ISO_HOUR_PATTERN);
  return match ? Number(match[1]) : 0;
}

export function groupEventDateTimeOptions(
  options: EventDateTimeOption[]
): EventDateOptionGroup[] {
  const byDate = new Map<string, Set<number>>();

  for (const option of options) {
    const hours = byDate.get(option.date) ?? new Set<number>();
    hours.add(option.startHour);
    byDate.set(option.date, hours);
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, hours]) => ({
      date,
      hours: [...hours].sort((a, b) => a - b),
    }));
}

function legacyEventOptionGroups(event: EventResult): EventDateOptionGroup[] {
  const startHour = parseIsoHour(event.start_date);
  const finishHour = parseIsoHour(event.finish_date);
  const hours = Array.from(
    { length: Math.max(finishHour - startHour, 0) },
    (_, i) => startHour + i
  );

  return getDatesInRange(
    event.start_date.slice(0, 10),
    event.finish_date.slice(0, 10)
  ).map((date) => ({ date, hours }));
}

export function getEventOptionGroups(
  event: EventResult
): EventDateOptionGroup[] {
  const groups = groupEventDateTimeOptions(event.date_time_options ?? []);
  return groups.length > 0 ? groups : legacyEventOptionGroups(event);
}

export function getEventHoursForDate(
  event: EventResult,
  date: string
): number[] {
  return (
    getEventOptionGroups(event).find((group) => group.date === date)?.hours ??
    []
  );
}

export function formatHour(hour: number): string {
  return `${String(hour).padStart(2, "0")}:00`;
}

export function formatEventOptionsSummary(event: EventResult): string {
  const groups = getEventOptionGroups(event);

  if (groups.length === 0) {
    return `${fmtDate(event.start_date.slice(0, 10))} ${fmtHour(event.start_date)} - ${fmtDate(event.finish_date.slice(0, 10))} ${fmtHour(event.finish_date)}`;
  }

  return groups
    .map((group) => {
      const hours = group.hours.map(formatHour).join(", ");
      return `${fmtDate(group.date)} ${hours}`;
    })
    .join(" · ");
}

export function formatEventDatesSummary(event: EventResult): string {
  const groups = getEventOptionGroups(event);
  const dates = [...new Set(groups.map((group) => group.date))];

  if (dates.length === 0) {
    return `${fmtDate(event.start_date.slice(0, 10))} - ${fmtDate(event.finish_date.slice(0, 10))}`;
  }

  return dates.map(fmtDate).join(" · ");
}

export function getEventStatus(event: {
  finish_date: string;
  status: string;
}): "active" | "finished" | "archived" {
  return event.status as "active" | "finished" | "archived";
}

const API_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const PT_BR_DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4})$/;

export function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function formatDateForDisplay(date: string): string {
  const match = date.match(API_DATE_PATTERN);
  if (!match) {
    return date;
  }
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

export function maskPtBrDate(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function parsePtBrDate(value: string): string {
  const match = value.match(PT_BR_DATE_PATTERN);
  if (!match) {
    return "";
  }
  const [, day, month, year] = match;
  const parsed = new Date(Number(year), Number(month) - 1, Number(day));
  if (
    parsed.getFullYear() !== Number(year) ||
    parsed.getMonth() !== Number(month) - 1 ||
    parsed.getDate() !== Number(day)
  ) {
    return "";
  }
  return `${year}-${month}-${day}`;
}

export function parseApiDateToLocalDate(date: string): Date | undefined {
  const match = date.match(API_DATE_PATTERN);
  if (!match) {
    return;
  }
  const [, year, month, day] = match;
  return new Date(Number(year), Number(month) - 1, Number(day));
}
