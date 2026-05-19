import { EventDateRange } from "./event-date-range.value-object";

const ONE_HOUR_IN_MS = 60 * 60 * 1000;
const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const EVENT_TIME_ZONE = "America/Maceio";

export interface EventDateTimeOptionInput {
  date?: string;
  slot_start_at?: string;
  startHour?: number;
}

export interface EventDateTimeOption {
  date: string;
  slotEndAt: Date;
  slotStartAt: Date;
  startHour: number;
}

export class InvalidEventDateTimeOptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidEventDateTimeOptionError";
  }
}

export function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseDateOnly(date: string): Date {
  if (!DATE_ONLY_REGEX.test(date)) {
    throw new InvalidEventDateTimeOptionError("Event option date is invalid");
  }

  const parsed = new Date(`${date}T00:00:00.000Z`);

  if (Number.isNaN(parsed.getTime()) || formatUtcDate(parsed) !== date) {
    throw new InvalidEventDateTimeOptionError("Event option date is invalid");
  }

  return parsed;
}

export function createUtcDateAtHour(date: string, hour: number): Date {
  if (!(Number.isInteger(hour) && hour >= 0 && hour <= 23)) {
    throw new InvalidEventDateTimeOptionError("Event option hour is invalid");
  }

  const parsed = parseDateOnly(date);
  parsed.setUTCHours(hour, 0, 0, 0);
  return parsed;
}

function getTimeZoneParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
    hourCycle: "h23",
    minute: "2-digit",
    month: "2-digit",
    second: "2-digit",
    timeZone,
    year: "numeric",
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)])
  );

  return values;
}

function getEventLocalDateAndHour(slotStartAt: Date) {
  const parts = getTimeZoneParts(slotStartAt, EVENT_TIME_ZONE);

  return {
    date: `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(
      parts.day
    ).padStart(2, "0")}`,
    startHour: parts.hour,
  };
}

function parseSlotStartAt(value: string): Date {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    throw new InvalidEventDateTimeOptionError(
      "Event option slot start date is invalid"
    );
  }

  return parsed;
}

function toOption(input: EventDateTimeOptionInput): EventDateTimeOption {
  if (input.slot_start_at) {
    const slotStartAt = parseSlotStartAt(input.slot_start_at);
    const slotEndAt = new Date(slotStartAt.getTime() + ONE_HOUR_IN_MS);
    const { date, startHour } = getEventLocalDateAndHour(slotStartAt);

    return {
      date,
      startHour,
      slotStartAt,
      slotEndAt,
    };
  }

  if (!input.date) {
    throw new InvalidEventDateTimeOptionError("Event option date is required");
  }

  const startHour = input.startHour;

  if (
    typeof startHour !== "number" ||
    !Number.isInteger(startHour) ||
    startHour < 0 ||
    startHour > 23
  ) {
    throw new InvalidEventDateTimeOptionError("Event option hour is invalid");
  }

  const slotStartAt = createUtcDateAtHour(input.date, startHour);
  const slotEndAt = new Date(slotStartAt.getTime() + ONE_HOUR_IN_MS);

  return {
    date: input.date,
    startHour,
    slotStartAt,
    slotEndAt,
  };
}

export function sortEventDateTimeOptions(
  options: EventDateTimeOption[]
): EventDateTimeOption[] {
  return [...options].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.startHour - b.startHour ||
      a.slotStartAt.getTime() - b.slotStartAt.getTime()
  );
}

export function validateEventDateTimeOptions(
  inputs: EventDateTimeOptionInput[],
  now: Date = new Date()
): EventDateTimeOption[] {
  if (inputs.length === 0) {
    throw new InvalidEventDateTimeOptionError(
      "At least one event date-time option is required"
    );
  }

  const seen = new Set<string>();
  const options = inputs.map((input) => {
    const option = toOption(input);
    const key = `${option.date}:${option.startHour}`;

    if (seen.has(key)) {
      throw new InvalidEventDateTimeOptionError(
        "Event date-time options must be unique"
      );
    }
    seen.add(key);

    if (option.slotStartAt.getTime() < now.getTime()) {
      throw new InvalidEventDateTimeOptionError(
        "Event option start date must not be in the past"
      );
    }

    return option;
  });

  return sortEventDateTimeOptions(options);
}

export function deriveDateRangeFromOptions(
  options: EventDateTimeOption[],
  now: Date = new Date()
): EventDateRange {
  if (options.length === 0) {
    throw new InvalidEventDateTimeOptionError(
      "At least one event date-time option is required"
    );
  }

  const sorted = sortEventDateTimeOptions(options);
  const startDate = sorted[0].slotStartAt;
  const finishDate = sorted.reduce(
    (latest, option) =>
      option.slotEndAt.getTime() > latest.getTime() ? option.slotEndAt : latest,
    sorted[0].slotEndAt
  );

  return EventDateRange.create(startDate, finishDate, now);
}
