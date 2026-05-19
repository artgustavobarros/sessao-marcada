import { vi } from "vitest";
import { GetBestDatesEventNotFoundError } from "@/events/application/get-best-dates/get-best-dates.errors";
import { GetBestDatesUseCase } from "@/events/application/get-best-dates/get-best-dates.use-case";
import { Event } from "@/events/domain/event.entity";
import type {
  BestDateResult,
  IEventRepository,
} from "@/events/domain/event.repository";
import { EventDateRange } from "@/events/domain/event-date-range.value-object";
import { EventName } from "@/events/domain/event-name.value-object";

const NOW = new Date("2026-05-01T00:00:00.000Z");
const ACTIVE_START = new Date("2026-05-03T04:00:00.000Z");
const ACTIVE_FINISH = new Date("2026-05-10T18:00:00.000Z");

function makeEvent() {
  return new Event(
    "00000000-0000-0000-0000-000000000001",
    EventName.create("My Event"),
    "my-event",
    EventDateRange.create(ACTIVE_START, ACTIVE_FINISH, NOW)
  );
}

function makeMockRepo(
  overrides: Partial<IEventRepository> = {},
  bestDates: BestDateResult[] = []
): IEventRepository {
  return {
    findBySlug: vi.fn().mockResolvedValue(makeEvent()),
    findBestDates: vi.fn().mockResolvedValue(bestDates),
    acceptInviteAtomic: vi.fn(),
    archiveActiveById: vi.fn(),
    deleteArchivedById: vi.fn(),
    createAtomic: vi.fn(),
    findActive: vi.fn(),
    findAll: vi.fn(),
    findAllByCreator: vi.fn(),
    findById: vi.fn(),
    updateInviteAtomic: vi.fn(),
    ...overrides,
  };
}

describe("GetBestDatesUseCase", () => {
  it("throws when the event does not exist", async () => {
    const useCase = new GetBestDatesUseCase(
      makeMockRepo({ findBySlug: vi.fn().mockResolvedValue(null) })
    );

    await expect(useCase.execute("missing-event")).rejects.toThrow(
      GetBestDatesEventNotFoundError
    );
  });

  it("returns empty array when the event has no participants", async () => {
    const useCase = new GetBestDatesUseCase(makeMockRepo({}, []));

    await expect(useCase.execute("my-event")).resolves.toEqual([]);
  });

  it("returns a perfect_match entry when all participants chose the same date and hour", async () => {
    const perfectMatch: BestDateResult = {
      date: "2026-05-05",
      participants: ["Alice", "Bob", "Carol"],
      startHour: 14,
      count: 3,
      totalParticipants: 3,
      tier: "perfect_match",
    };
    const useCase = new GetBestDatesUseCase(makeMockRepo({}, [perfectMatch]));

    const result = await useCase.execute("my-event");
    expect(result).toHaveLength(1);
    expect(result[0].tier).toBe("perfect_match");
    expect(result[0].count).toBe(3);
    expect(result[0].totalParticipants).toBe(3);
  });

  it("returns a day_and_hour entry when most (not all) chose the same date and hour", async () => {
    const dayAndHour: BestDateResult = {
      date: "2026-05-05",
      participants: ["Alice", "Bob"],
      startHour: 14,
      count: 2,
      totalParticipants: 3,
      tier: "day_and_hour",
    };
    const useCase = new GetBestDatesUseCase(makeMockRepo({}, [dayAndHour]));

    const result = await useCase.execute("my-event");
    expect(result[0].tier).toBe("day_and_hour");
    expect(result[0].startHour).toBe(14);
  });

  it("returns a day_only entry when participants share a date but not an hour", async () => {
    const dayOnly: BestDateResult = {
      date: "2026-05-05",
      participants: ["Alice", "Bob", "Carol"],
      startHour: null,
      count: 3,
      totalParticipants: 3,
      tier: "day_only",
    };
    const useCase = new GetBestDatesUseCase(makeMockRepo({}, [dayOnly]));

    const result = await useCase.execute("my-event");
    expect(result[0].tier).toBe("day_only");
    expect(result[0].startHour).toBeNull();
  });

  it("passes repository results through without modification", async () => {
    const entries: BestDateResult[] = Array.from({ length: 3 }, (_, i) => ({
      date: `2026-05-0${i + 3}`,
      participants: ["Alice", "Bob"],
      startHour: 10,
      count: 2,
      totalParticipants: 3,
      tier: "day_and_hour" as const,
    }));
    const repo = makeMockRepo({}, entries);
    const useCase = new GetBestDatesUseCase(repo);

    const result = await useCase.execute("my-event");
    expect(result).toEqual(entries);
  });

  it("delegates to repository.findBestDates with the event id", async () => {
    const repo = makeMockRepo({}, []);
    const useCase = new GetBestDatesUseCase(repo);

    await useCase.execute("my-event");

    expect(repo.findBestDates).toHaveBeenCalledWith(
      "00000000-0000-0000-0000-000000000001"
    );
  });
});
