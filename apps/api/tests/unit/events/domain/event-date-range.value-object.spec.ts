import {
  EventDateRange,
  InvalidEventDateRangeError,
} from "@/events/domain/event-date-range.value-object";

const now = new Date("2026-04-25T12:00:00.000Z");
const todayEarly = new Date("2026-04-25T01:00:00.000Z");
const todayLate = new Date("2026-04-25T23:59:59.999Z");
const tomorrowEarly = new Date("2026-04-26T01:00:00.000Z");
const tomorrowLate = new Date("2026-04-26T23:59:59.999Z");
const dayAfterTomorrow = new Date("2026-04-27T00:00:00.000Z");
const pastDay = new Date("2026-04-24T23:59:59.999Z");

describe("EventDateRange", () => {
  describe("start date in the past", () => {
    it("throws when start date is before today", () => {
      expect(() => EventDateRange.create(pastDay, tomorrowEarly, now)).toThrow(
        InvalidEventDateRangeError
      );
      expect(() => EventDateRange.create(pastDay, tomorrowEarly, now)).toThrow(
        "Start date must not be in the past"
      );
    });
  });

  describe("finish date in the past", () => {
    it("throws when finish date is before today", () => {
      expect(() => EventDateRange.create(tomorrowEarly, pastDay, now)).toThrow(
        InvalidEventDateRangeError
      );
      expect(() => EventDateRange.create(tomorrowEarly, pastDay, now)).toThrow(
        "Finish date must not be in the past"
      );
    });
  });

  describe("finish date not after start date", () => {
    it("treats finish date earlier today as past when it is before now", () => {
      expect(() => EventDateRange.create(todayLate, todayEarly, now)).toThrow(
        "Finish date must not be in the past"
      );
    });

    it("throws when finish date equals start date", () => {
      expect(() =>
        EventDateRange.create(tomorrowEarly, tomorrowEarly, now)
      ).toThrow("Finish date must be strictly after start date");
    });

    it("accepts finish date on the same day when the finish instant is after start", () => {
      const range = EventDateRange.create(tomorrowEarly, tomorrowLate, now);

      expect(range.startDate).toEqual(tomorrowEarly);
      expect(range.finishDate).toEqual(tomorrowLate);
    });

    it("throws when finish date is before start date", () => {
      expect(() =>
        EventDateRange.create(dayAfterTomorrow, tomorrowEarly, now)
      ).toThrow("Finish date must be strictly after start date");
    });
  });

  describe("valid range", () => {
    it("accepts start later today when finish is after start", () => {
      const range = EventDateRange.create(todayLate, tomorrowEarly, now);
      expect(range.startDate).toEqual(todayLate);
      expect(range.finishDate).toEqual(tomorrowEarly);
    });

    it("preserves original time components", () => {
      const range = EventDateRange.create(todayLate, dayAfterTomorrow, now);
      expect(range.startDate).toEqual(todayLate);
      expect(range.finishDate).toEqual(dayAfterTomorrow);
    });
  });

  describe("invalid calendar dates", () => {
    it("Date constructor rolls over invalid dates — Zod must catch them before domain", () => {
      // 2026-02-30 does not exist; Node 25 rolls it over to 2026-03-02 (not NaN).
      // Zod's .datetime() rejects it as invalid ISO 8601 before it ever reaches domain.
      // This test documents that the domain cannot self-detect rolled-over dates.
      const rolled = new Date("2026-02-30");
      expect(Number.isNaN(rolled.getTime())).toBe(false);
      expect(rolled.getMonth()).toBe(2); // March (0-indexed)
    });
  });
});
