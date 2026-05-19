import type { EventDateRange } from "./event-date-range.value-object";
import {
  createUtcDateAtHour,
  type EventDateTimeOption,
  formatUtcDate,
} from "./event-date-time-option";

const ONE_HOUR_IN_MS = 60 * 60 * 1000;

export interface EventDayAvailabilityOption {
  date: string;
  startHours: number[];
}

export interface EventSelectedAvailability {
  date: string;
  startHour: number;
}

export interface ValidatedEventAvailability {
  date: string;
  slotEndAt: Date;
  slotStartAt: Date;
  startHour: number;
}

export class InvalidEventAvailabilityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidEventAvailabilityError";
  }
}

export function getEventDayAvailabilityOptions(
  dateRange: EventDateRange
): EventDayAvailabilityOption[] {
  const options: EventDayAvailabilityOption[] = [];
  const cursor = new Date(dateRange.startDate);
  cursor.setUTCHours(0, 0, 0, 0);

  const finalDay = new Date(dateRange.finishDate);
  finalDay.setUTCHours(0, 0, 0, 0);

  while (cursor.getTime() <= finalDay.getTime()) {
    const dayDate = formatUtcDate(cursor);
    const startHours: number[] = [];

    for (let hour = 0; hour < 24; hour += 1) {
      const slotStartAt = createUtcDateAtHour(dayDate, hour);
      const slotEndAt = new Date(slotStartAt.getTime() + ONE_HOUR_IN_MS);

      if (
        slotStartAt.getTime() >= dateRange.startDate.getTime() &&
        slotEndAt.getTime() <= dateRange.finishDate.getTime()
      ) {
        startHours.push(hour);
      }
    }

    if (startHours.length > 0) {
      options.push({ date: dayDate, startHours });
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return options;
}

export function getEventDayAvailabilityOptionsFromDateTimeOptions(
  dateTimeOptions: EventDateTimeOption[]
): EventDayAvailabilityOption[] {
  const byDate = new Map<string, Set<number>>();

  for (const option of dateTimeOptions) {
    const hours = byDate.get(option.date) ?? new Set<number>();
    hours.add(option.startHour);
    byDate.set(option.date, hours);
  }

  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, hours]) => ({
      date,
      startHours: [...hours].sort((a, b) => a - b),
    }));
}

export function validateSelectedEventAvailabilities(
  selections: EventSelectedAvailability[],
  dateRangeOrOptions: EventDateRange | EventDateTimeOption[]
): ValidatedEventAvailability[] {
  if (selections.length === 0) {
    throw new InvalidEventAvailabilityError(
      "At least one availability must be selected"
    );
  }

  const dateTimeOptionsByKey = Array.isArray(dateRangeOrOptions)
    ? new Map(
        dateRangeOrOptions.map((option) => [
          `${option.date}:${option.startHour}`,
          option,
        ])
      )
    : null;
  const optionsByDate = new Map(
    (Array.isArray(dateRangeOrOptions)
      ? getEventDayAvailabilityOptionsFromDateTimeOptions(dateRangeOrOptions)
      : getEventDayAvailabilityOptions(dateRangeOrOptions)
    ).map((option) => [option.date, option.startHours])
  );
  const seenDates = new Set<string>();

  return selections.map((selection) => {
    if (seenDates.has(selection.date)) {
      throw new InvalidEventAvailabilityError(
        "Only one hour can be selected per date"
      );
    }

    seenDates.add(selection.date);

    if (!Number.isInteger(selection.startHour)) {
      throw new InvalidEventAvailabilityError("Availability hour is invalid");
    }

    const validHours = optionsByDate.get(selection.date);

    if (!validHours) {
      throw new InvalidEventAvailabilityError(
        "Availability date is outside the event range"
      );
    }

    if (!validHours.includes(selection.startHour)) {
      throw new InvalidEventAvailabilityError(
        "Availability hour is outside the event range"
      );
    }

    const dateTimeOption = dateTimeOptionsByKey?.get(
      `${selection.date}:${selection.startHour}`
    );
    const slotStartAt =
      dateTimeOption?.slotStartAt ??
      createUtcDateAtHour(selection.date, selection.startHour);
    const slotEndAt =
      dateTimeOption?.slotEndAt ??
      new Date(slotStartAt.getTime() + ONE_HOUR_IN_MS);

    return {
      date: selection.date,
      startHour: selection.startHour,
      slotStartAt,
      slotEndAt,
    };
  });
}
