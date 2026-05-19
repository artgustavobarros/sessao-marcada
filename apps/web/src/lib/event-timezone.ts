import { TZDate } from "@date-fns/tz";

export const EVENT_TIME_ZONE = "America/Maceio";

export interface EventDateTimeOptionInput {
  date: string;
  slot_start_at: string;
  startHour: number;
}

export function toEventSlotStartIso(date: string, startHour: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const zonedDate = new TZDate(
    year,
    month - 1,
    day,
    startHour,
    0,
    0,
    0,
    EVENT_TIME_ZONE
  );

  return new Date(zonedDate.getTime()).toISOString();
}
