import type { EventResult } from "../../../src/lib/api";
import {
  formatEventDatesSummary,
  formatEventOptionsSummary,
} from "../../../src/lib/date-utils";

const baseEvent: EventResult = {
  date_time_options: [],
  finish_date: "2099-05-05T18:00:00.000Z",
  id: "event-1",
  name: "Sessao Marcada",
  participants_count: 0,
  slug: "sessao-marcada",
  start_date: "2099-05-03T09:00:00.000Z",
  status: "active",
};

describe("date utility event summaries", () => {
  it("formats explicit date-time options as dates without hours", () => {
    const event: EventResult = {
      ...baseEvent,
      date_time_options: [
        {
          date: "2099-05-03",
          slot_end_at: "2099-05-03T10:00:00.000Z",
          slot_start_at: "2099-05-03T09:00:00.000Z",
          startHour: 9,
        },
        {
          date: "2099-05-04",
          slot_end_at: "2099-05-04T15:00:00.000Z",
          slot_start_at: "2099-05-04T14:00:00.000Z",
          startHour: 14,
        },
      ],
    };

    const summary = formatEventDatesSummary(event);

    expect(summary).toBe("3 mai · 4 mai");
    for (const hour of ["09:00", "14:00", "18:00"]) {
      expect(summary).not.toContain(hour);
    }
  });

  it("deduplicates repeated date-time option dates", () => {
    const event: EventResult = {
      ...baseEvent,
      date_time_options: [
        {
          date: "2099-05-03",
          slot_end_at: "2099-05-03T10:00:00.000Z",
          slot_start_at: "2099-05-03T09:00:00.000Z",
          startHour: 9,
        },
        {
          date: "2099-05-03",
          slot_end_at: "2099-05-03T15:00:00.000Z",
          slot_start_at: "2099-05-03T14:00:00.000Z",
          startHour: 14,
        },
      ],
    };

    const summary = formatEventDatesSummary(event);

    expect(summary).toBe("3 mai");
    expect(summary).not.toContain("09:00");
    expect(summary).not.toContain("14:00");
  });

  it("formats legacy events as date-only ranges", () => {
    const summary = formatEventDatesSummary(baseEvent);

    expect(summary).toBe("3 mai · 4 mai · 5 mai");
    expect(summary).not.toContain("09:00");
    expect(summary).not.toContain("18:00");
  });

  it("keeps full option summaries available for event detail", () => {
    const event: EventResult = {
      ...baseEvent,
      date_time_options: [
        {
          date: "2099-05-03",
          slot_end_at: "2099-05-03T10:00:00.000Z",
          slot_start_at: "2099-05-03T09:00:00.000Z",
          startHour: 9,
        },
      ],
    };

    expect(formatEventOptionsSummary(event)).toBe("3 mai 09:00");
  });
});
