import { vi } from "vitest";
import { EventNotFoundError } from "@/events/application/get-event/get-event.errors";
import {
  GetAllEventsUseCase,
  GetEventByIdUseCase,
  GetEventBySlugUseCase,
} from "@/events/application/get-event/get-event.use-case";
import { Event } from "@/events/domain/event.entity";
import type {
  EventReadProjection,
  IEventRepository,
} from "@/events/domain/event.repository";
import { EventDateRange } from "@/events/domain/event-date-range.value-object";
import { EventName } from "@/events/domain/event-name.value-object";

const NOW = new Date("2099-04-25T12:00:00.000Z");
const FUTURE_1H = new Date("2099-04-25T13:00:00.000Z");
const FUTURE_2H = new Date("2099-04-26T14:00:00.000Z");
const AFTER_FINISH = new Date("2099-04-26T23:00:00.000Z");
const UUID = "00000000-0000-0000-0000-000000000001";
const CREATOR_ID = "00000000-0000-0000-0000-000000000111";

function withParticipantsCount(
  event: Event,
  participantsCount = 0
): EventReadProjection {
  return Object.assign(event, { participantsCount });
}

function makeEvent(participantsCount = 0): EventReadProjection {
  return withParticipantsCount(
    new Event(
      UUID,
      EventName.create("My Cool Event"),
      "my-cool-event",
      EventDateRange.create(FUTURE_1H, FUTURE_2H, NOW)
    ),
    participantsCount
  );
}

function makeArchivedEvent(): EventReadProjection {
  return withParticipantsCount(
    new Event(
      UUID,
      EventName.create("Archived Event"),
      "archived-event",
      EventDateRange.create(FUTURE_1H, FUTURE_2H, NOW),
      NOW
    )
  );
}

function makeFinishedEvent(): EventReadProjection {
  return withParticipantsCount(
    new Event(
      UUID,
      EventName.create("Finished Event"),
      "finished-event",
      EventDateRange.reconstitute(
        new Date("2026-04-25T10:00:00.000Z"),
        new Date("2026-04-25T11:00:00.000Z")
      )
    )
  );
}

function makeSameFinishDayEvent(): EventReadProjection {
  return withParticipantsCount(
    new Event(
      UUID,
      EventName.create("Same Finish Day Event"),
      "same-finish-day-event",
      EventDateRange.reconstitute(FUTURE_1H, FUTURE_2H)
    )
  );
}

function makeMockRepo(
  overrides: Partial<IEventRepository> = {}
): IEventRepository {
  return {
    acceptInviteAtomic: vi.fn().mockResolvedValue({
      success: false,
      reason: "duplicate_participant_name",
    }),
    findActive: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    findAllByCreator: vi.fn().mockResolvedValue([]),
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
    createAtomic: vi.fn(),
    findBestDates: vi.fn().mockResolvedValue([]),
    updateInviteAtomic: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
    ...overrides,
  };
}

describe("GetAllEventsUseCase", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns an empty array when no creator events exist", async () => {
    const useCase = new GetAllEventsUseCase(makeMockRepo());
    await expect(useCase.execute(CREATOR_ID)).resolves.toEqual([]);
  });

  it("calls findAllByCreator", async () => {
    const repo = makeMockRepo();
    const useCase = new GetAllEventsUseCase(repo);
    await useCase.execute(CREATOR_ID);
    expect(repo.findAllByCreator).toHaveBeenCalledWith(CREATOR_ID);
  });

  it("returns mapped event data for creator events", async () => {
    const event = makeEvent();
    const repo = makeMockRepo({
      findAllByCreator: vi.fn().mockResolvedValue([event]),
    });
    const useCase = new GetAllEventsUseCase(repo);
    const result = await useCase.execute(CREATOR_ID);
    expect(result).toEqual([
      {
        id: UUID,
        name: "My Cool Event",
        slug: "my-cool-event",
        start_date: FUTURE_1H,
        finish_date: FUTURE_2H,
        date_time_options: [],
        participants_count: 0,
        status: "active",
      },
    ]);
  });

  it("returns participants_count for listed events", async () => {
    const repo = makeMockRepo({
      findAllByCreator: vi.fn().mockResolvedValue([makeEvent(3)]),
    });
    const useCase = new GetAllEventsUseCase(repo);

    const result = await useCase.execute(CREATOR_ID);

    expect(result[0]?.participants_count).toBe(3);
  });

  it("returns archived status when the event is archived", async () => {
    const repo = makeMockRepo({
      findAllByCreator: vi.fn().mockResolvedValue([makeArchivedEvent()]),
    });
    const useCase = new GetAllEventsUseCase(repo);
    const result = await useCase.execute(CREATOR_ID);

    expect(result[0]?.status).toBe("archived");
  });

  it("returns finished status when the event is not archived and already ended", async () => {
    const repo = makeMockRepo({
      findAllByCreator: vi.fn().mockResolvedValue([makeFinishedEvent()]),
    });
    const useCase = new GetAllEventsUseCase(repo);
    const result = await useCase.execute(CREATOR_ID);

    expect(result[0]?.status).toBe("finished");
  });

  it("returns finished status after the event finish instant", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(AFTER_FINISH);

    const repo = makeMockRepo({
      findAllByCreator: vi.fn().mockResolvedValue([makeSameFinishDayEvent()]),
    });
    const useCase = new GetAllEventsUseCase(repo);
    const result = await useCase.execute(CREATOR_ID);

    expect(result[0]?.status).toBe("finished");
  });
});

describe("GetEventByIdUseCase", () => {
  it("throws EventNotFoundError when event not found", async () => {
    const useCase = new GetEventByIdUseCase(makeMockRepo());
    await expect(useCase.execute(UUID)).rejects.toThrow(EventNotFoundError);
  });

  it("calls findById with the given id", async () => {
    const repo = makeMockRepo();
    const useCase = new GetEventByIdUseCase(repo);
    await expect(useCase.execute(UUID)).rejects.toThrow();
    expect(repo.findById).toHaveBeenCalledWith(UUID);
  });

  it("returns mapped event data when found", async () => {
    const event = makeEvent(2);
    const repo = makeMockRepo({ findById: vi.fn().mockResolvedValue(event) });
    const useCase = new GetEventByIdUseCase(repo);
    const result = await useCase.execute(UUID);
    expect(result).toEqual({
      id: UUID,
      name: "My Cool Event",
      slug: "my-cool-event",
      start_date: FUTURE_1H,
      finish_date: FUTURE_2H,
      date_time_options: [],
      participants_count: 2,
      status: "active",
    });
  });
});

describe("GetEventBySlugUseCase", () => {
  it("throws EventNotFoundError when event not found", async () => {
    const useCase = new GetEventBySlugUseCase(makeMockRepo());
    await expect(useCase.execute("my-cool-event")).rejects.toThrow(
      EventNotFoundError
    );
  });

  it("calls findBySlug with the given slug", async () => {
    const repo = makeMockRepo();
    const useCase = new GetEventBySlugUseCase(repo);
    await expect(useCase.execute("my-cool-event")).rejects.toThrow();
    expect(repo.findBySlug).toHaveBeenCalledWith("my-cool-event");
  });

  it("returns mapped event data when found", async () => {
    const event = makeEvent(1);
    const repo = makeMockRepo({
      findBySlug: vi.fn().mockResolvedValue(event),
    });
    const useCase = new GetEventBySlugUseCase(repo);
    const result = await useCase.execute("my-cool-event");
    expect(result).toEqual({
      id: UUID,
      name: "My Cool Event",
      slug: "my-cool-event",
      start_date: FUTURE_1H,
      finish_date: FUTURE_2H,
      date_time_options: [],
      participants_count: 1,
      status: "active",
    });
  });
});
