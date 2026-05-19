import {
  getEventDayAvailabilityOptions,
  getEventDayAvailabilityOptionsFromDateTimeOptions,
  InvalidEventAvailabilityError,
  validateSelectedEventAvailabilities,
} from "@/events/domain/event-availability-slot";
import { EventDateRange } from "@/events/domain/event-date-range.value-object";
import { validateEventDateTimeOptions } from "@/events/domain/event-date-time-option";

const NOW = new Date("2026-05-01T00:00:00.000Z");

describe("event availability slots", () => {
  it("derives first, middle, and final day hour options", () => {
    const dateRange = EventDateRange.create(
      new Date("2026-05-03T04:00:00.000Z"),
      new Date("2026-05-05T18:00:00.000Z"),
      NOW
    );

    expect(getEventDayAvailabilityOptions(dateRange)).toEqual([
      {
        date: "2026-05-03",
        startHours: Array.from({ length: 20 }, (_, index) => index + 4),
      },
      {
        date: "2026-05-04",
        startHours: Array.from({ length: 24 }, (_, index) => index),
      },
      {
        date: "2026-05-05",
        startHours: Array.from({ length: 18 }, (_, index) => index),
      },
    ]);
  });

  it("rejects empty selections", () => {
    const dateRange = EventDateRange.create(
      new Date("2026-05-03T04:00:00.000Z"),
      new Date("2026-05-05T18:00:00.000Z"),
      NOW
    );

    expect(() => validateSelectedEventAvailabilities([], dateRange)).toThrow(
      new InvalidEventAvailabilityError(
        "At least one availability must be selected"
      )
    );
  });

  it("rejects duplicate dates", () => {
    const dateRange = EventDateRange.create(
      new Date("2026-05-03T04:00:00.000Z"),
      new Date("2026-05-05T18:00:00.000Z"),
      NOW
    );

    expect(() =>
      validateSelectedEventAvailabilities(
        [
          { date: "2026-05-03", startHour: 4 },
          { date: "2026-05-03", startHour: 5 },
        ],
        dateRange
      )
    ).toThrow("Only one hour can be selected per date");
  });

  it("rejects dates outside the event range", () => {
    const dateRange = EventDateRange.create(
      new Date("2026-05-03T04:00:00.000Z"),
      new Date("2026-05-05T18:00:00.000Z"),
      NOW
    );

    expect(() =>
      validateSelectedEventAvailabilities(
        [{ date: "2026-05-02", startHour: 4 }],
        dateRange
      )
    ).toThrow("Availability date is outside the event range");
  });

  it("rejects hours outside the allowed day window", () => {
    const dateRange = EventDateRange.create(
      new Date("2026-05-03T04:00:00.000Z"),
      new Date("2026-05-05T18:00:00.000Z"),
      NOW
    );

    expect(() =>
      validateSelectedEventAvailabilities(
        [{ date: "2026-05-05", startHour: 18 }],
        dateRange
      )
    ).toThrow("Availability hour is outside the event range");
  });

  it("returns validated slot timestamps for multiple days", () => {
    const dateRange = EventDateRange.create(
      new Date("2026-05-03T04:00:00.000Z"),
      new Date("2026-05-05T18:00:00.000Z"),
      NOW
    );

    expect(
      validateSelectedEventAvailabilities(
        [
          { date: "2026-05-03", startHour: 4 },
          { date: "2026-05-05", startHour: 17 },
        ],
        dateRange
      )
    ).toEqual([
      {
        date: "2026-05-03",
        startHour: 4,
        slotStartAt: new Date("2026-05-03T04:00:00.000Z"),
        slotEndAt: new Date("2026-05-03T05:00:00.000Z"),
      },
      {
        date: "2026-05-05",
        startHour: 17,
        slotStartAt: new Date("2026-05-05T17:00:00.000Z"),
        slotEndAt: new Date("2026-05-05T18:00:00.000Z"),
      },
    ]);
  });

  it("derives options from explicit non-consecutive date-time options", () => {
    const options = validateEventDateTimeOptions(
      [
        { date: "2026-05-03", startHour: 4 },
        { date: "2026-05-05", startHour: 17 },
        { date: "2026-05-03", startHour: 6 },
      ],
      NOW
    );

    expect(getEventDayAvailabilityOptionsFromDateTimeOptions(options)).toEqual([
      { date: "2026-05-03", startHours: [4, 6] },
      { date: "2026-05-05", startHours: [17] },
    ]);
  });

  it("rejects an unconfigured middle date when explicit options are used", () => {
    const options = validateEventDateTimeOptions(
      [
        { date: "2026-05-03", startHour: 4 },
        { date: "2026-05-05", startHour: 17 },
      ],
      NOW
    );

    expect(() =>
      validateSelectedEventAvailabilities(
        [{ date: "2026-05-04", startHour: 4 }],
        options
      )
    ).toThrow("Availability date is outside the event range");
  });

  it("rejects an unconfigured hour when explicit options are used", () => {
    const options = validateEventDateTimeOptions(
      [{ date: "2026-05-03", startHour: 4 }],
      NOW
    );

    expect(() =>
      validateSelectedEventAvailabilities(
        [{ date: "2026-05-03", startHour: 5 }],
        options
      )
    ).toThrow("Availability hour is outside the event range");
  });
});
