import { vi } from "vitest";
import { CreateEventUseCase } from "@/events/application/create-event/create-event.use-case";
import type { Event } from "@/events/domain/event.entity";
import type {
  CreateAtomicResult,
  IEventRepository,
} from "@/events/domain/event.repository";
import { InvalidEventDateRangeError } from "@/events/domain/event-date-range.value-object";
import { InvalidEventDateTimeOptionError } from "@/events/domain/event-date-time-option";
import { InvalidEventNameError } from "@/events/domain/event-name.value-object";

const NOW = new Date("2026-04-25T12:00:00.000Z");
const FUTURE_1H = new Date("2026-04-25T13:00:00.000Z");
const FUTURE_2H = new Date("2026-04-26T14:00:00.000Z");
const PAST = new Date("2026-04-24T11:00:00.000Z");
const CREATOR_ID = "00000000-0000-0000-0000-000000000111";

function makeMockRepo(
  createAtomicResult: CreateAtomicResult = { success: true, event: {} as Event }
): IEventRepository {
  return {
    acceptInviteAtomic: vi.fn().mockResolvedValue({
      success: false,
      reason: "duplicate_participant_name",
    }),
    findActive: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    findAllByCreator: vi.fn().mockResolvedValue([]),
    findBestDates: vi.fn().mockResolvedValue([]),
    updateInviteAtomic: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
    findById: vi.fn().mockResolvedValue(null),
    findBySlug: vi.fn().mockResolvedValue(null),
    archiveActiveById: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
    deleteArchivedById: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
    createAtomic: vi
      .fn()
      .mockImplementation(async (event: Event) =>
        createAtomicResult.success
          ? { success: true, event }
          : createAtomicResult
      ),
  };
}

describe("CreateEventUseCase", () => {
  describe("name validation", () => {
    it("throws InvalidEventNameError when name is empty", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      await expect(
        useCase.execute(
          {
            name: "",
            start_date: FUTURE_1H.toISOString(),
            finish_date: FUTURE_2H.toISOString(),
          },
          CREATOR_ID,
          NOW
        )
      ).rejects.toThrow(InvalidEventNameError);
    });

    it("throws InvalidEventNameError when name is whitespace only", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      await expect(
        useCase.execute(
          {
            name: "   ",
            start_date: FUTURE_1H.toISOString(),
            finish_date: FUTURE_2H.toISOString(),
          },
          CREATOR_ID,
          NOW
        )
      ).rejects.toThrow(InvalidEventNameError);
    });

    it("throws InvalidEventNameError when trimmed name is too short", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      await expect(
        useCase.execute(
          {
            name: "ab",
            start_date: FUTURE_1H.toISOString(),
            finish_date: FUTURE_2H.toISOString(),
          },
          CREATOR_ID,
          NOW
        )
      ).rejects.toThrow(InvalidEventNameError);
    });

    it("throws InvalidEventNameError when name is too long after trim", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      await expect(
        useCase.execute(
          {
            name: "a".repeat(61),
            start_date: FUTURE_1H.toISOString(),
            finish_date: FUTURE_2H.toISOString(),
          },
          CREATOR_ID,
          NOW
        )
      ).rejects.toThrow(InvalidEventNameError);
    });
  });

  describe("date validation", () => {
    it("throws InvalidEventDateRangeError when start date is in the past", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      await expect(
        useCase.execute(
          {
            name: "Valid Name",
            start_date: PAST.toISOString(),
            finish_date: FUTURE_2H.toISOString(),
          },
          CREATOR_ID,
          NOW
        )
      ).rejects.toThrow(InvalidEventDateRangeError);
    });

    it("throws InvalidEventDateRangeError when finish date is in the past", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      await expect(
        useCase.execute(
          {
            name: "Valid Name",
            start_date: FUTURE_1H.toISOString(),
            finish_date: PAST.toISOString(),
          },
          CREATOR_ID,
          NOW
        )
      ).rejects.toThrow(InvalidEventDateRangeError);
    });

    it("throws InvalidEventDateRangeError when finish equals start", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      await expect(
        useCase.execute(
          {
            name: "Valid Name",
            start_date: FUTURE_1H.toISOString(),
            finish_date: FUTURE_1H.toISOString(),
          },
          CREATOR_ID,
          NOW
        )
      ).rejects.toThrow(InvalidEventDateRangeError);
    });

    it("throws InvalidEventDateRangeError when finish is before start", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      await expect(
        useCase.execute(
          {
            name: "Valid Name",
            start_date: FUTURE_2H.toISOString(),
            finish_date: FUTURE_1H.toISOString(),
          },
          CREATOR_ID,
          NOW
        )
      ).rejects.toThrow(InvalidEventDateRangeError);
    });
  });

  describe("persistence", () => {
    it("calls createAtomic with the constructed event", async () => {
      const repo = makeMockRepo();
      const useCase = new CreateEventUseCase(repo);
      await useCase.execute(
        {
          name: "New Event",
          start_date: FUTURE_1H.toISOString(),
          finish_date: FUTURE_2H.toISOString(),
        },
        CREATOR_ID,
        NOW
      );
      expect(repo.createAtomic).toHaveBeenCalledTimes(1);
    });

    it("attaches the authenticated creator ID to the event", async () => {
      const repo = makeMockRepo();
      const useCase = new CreateEventUseCase(repo);

      await useCase.execute(
        {
          name: "New Event",
          start_date: FUTURE_1H.toISOString(),
          finish_date: FUTURE_2H.toISOString(),
        },
        CREATOR_ID,
        NOW
      );

      expect(repo.createAtomic).toHaveBeenCalledWith(
        expect.objectContaining({ creatorUserId: CREATOR_ID })
      );
    });
  });

  describe("successful creation", () => {
    it("creates an event from explicit non-consecutive date-time options", async () => {
      const repo = makeMockRepo();
      const useCase = new CreateEventUseCase(repo);
      const result = await useCase.execute(
        {
          name: "My Event",
          date_time_options: [
            { slot_start_at: "2026-04-27T13:00:00.000Z" },
            { slot_start_at: "2026-04-25T16:00:00.000Z" },
            { slot_start_at: "2026-04-25T18:00:00.000Z" },
          ],
        },
        CREATOR_ID,
        NOW
      );

      expect(result.start_date).toEqual(new Date("2026-04-25T16:00:00.000Z"));
      expect(result.finish_date).toEqual(new Date("2026-04-27T14:00:00.000Z"));
      expect(result.date_time_options).toEqual([
        {
          date: "2026-04-25",
          startHour: 13,
          slot_start_at: new Date("2026-04-25T16:00:00.000Z"),
          slot_end_at: new Date("2026-04-25T17:00:00.000Z"),
        },
        {
          date: "2026-04-25",
          startHour: 15,
          slot_start_at: new Date("2026-04-25T18:00:00.000Z"),
          slot_end_at: new Date("2026-04-25T19:00:00.000Z"),
        },
        {
          date: "2026-04-27",
          startHour: 10,
          slot_start_at: new Date("2026-04-27T13:00:00.000Z"),
          slot_end_at: new Date("2026-04-27T14:00:00.000Z"),
        },
      ]);
    });

    it("accepts a future same-day option using the event local timezone", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      const result = await useCase.execute(
        {
          name: "Same Day Event",
          date_time_options: [{ slot_start_at: "2026-05-14T19:00:00.000Z" }],
        },
        CREATOR_ID,
        new Date("2026-05-14T18:30:00.000Z")
      );

      expect(result.start_date).toEqual(new Date("2026-05-14T19:00:00.000Z"));
      expect(result.date_time_options).toEqual([
        {
          date: "2026-05-14",
          startHour: 16,
          slot_start_at: new Date("2026-05-14T19:00:00.000Z"),
          slot_end_at: new Date("2026-05-14T20:00:00.000Z"),
        },
      ]);
    });

    it("rejects duplicate explicit date-time options", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      await expect(
        useCase.execute(
          {
            name: "My Event",
            date_time_options: [
              { date: "2026-04-25", startHour: 13 },
              { date: "2026-04-25", startHour: 13 },
            ],
          },
          CREATOR_ID,
          NOW
        )
      ).rejects.toThrow(InvalidEventDateTimeOptionError);
    });

    it("returns created event data with trimmed name", async () => {
      const useCase = new CreateEventUseCase(makeMockRepo());
      const result = await useCase.execute(
        {
          name: "  My Event  ",
          start_date: FUTURE_1H.toISOString(),
          finish_date: FUTURE_2H.toISOString(),
        },
        CREATOR_ID,
        NOW
      );
      expect(result.name).toBe("My Event");
      expect(result.start_date).toEqual(FUTURE_1H);
      expect(result.finish_date).toEqual(FUTURE_2H);
      expect(result.id).toBeDefined();
    });
  });
});
