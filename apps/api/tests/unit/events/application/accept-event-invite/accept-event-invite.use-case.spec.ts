import { vi } from "vitest";
import {
  AcceptEventInviteEventNotActiveError,
  AcceptEventInviteEventNotFoundError,
  DuplicateEventParticipantNameError,
} from "@/events/application/accept-event-invite/accept-event-invite.errors";
import { AcceptEventInviteUseCase } from "@/events/application/accept-event-invite/accept-event-invite.use-case";
import { Event } from "@/events/domain/event.entity";
import type {
  AcceptInviteAtomicResult,
  IEventRepository,
} from "@/events/domain/event.repository";
import { InvalidEventAvailabilityError } from "@/events/domain/event-availability-slot";
import { EventDateRange } from "@/events/domain/event-date-range.value-object";
import { EventName } from "@/events/domain/event-name.value-object";
import { InvalidEventParticipantNameError } from "@/events/domain/event-participant-name.value-object";

const NOW = new Date("2026-05-01T00:00:00.000Z");
const ACTIVE_START = new Date("2026-05-03T04:00:00.000Z");
const ACTIVE_FINISH = new Date("2026-05-05T18:00:00.000Z");
const AFTER_FINISH = new Date("2026-05-05T23:00:00.000Z");
const USER_ID = "00000000-0000-0000-0000-000000000030";

function makeActiveEvent() {
  return new Event(
    "00000000-0000-0000-0000-000000000010",
    EventName.create("My Event"),
    "my-event",
    EventDateRange.create(ACTIVE_START, ACTIVE_FINISH, NOW)
  );
}

function makeArchivedEvent() {
  return new Event(
    "00000000-0000-0000-0000-000000000010",
    EventName.create("My Event"),
    "my-event",
    EventDateRange.create(ACTIVE_START, ACTIVE_FINISH, NOW),
    NOW
  );
}

function makeMockRepo(
  overrides: Partial<IEventRepository> = {},
  acceptInviteAtomicResult: AcceptInviteAtomicResult = {
    success: true,
    participant: {
      id: "00000000-0000-0000-0000-000000000020",
      eventId: "00000000-0000-0000-0000-000000000010",
      name: "Arthur Silva",
      slug: "arthur-silva",
      userId: USER_ID,
      availabilities: [
        {
          date: "2026-05-03",
          startHour: 4,
          slotStartAt: new Date("2026-05-03T04:00:00.000Z"),
          slotEndAt: new Date("2026-05-03T05:00:00.000Z"),
        },
      ],
    },
  }
): IEventRepository {
  return {
    acceptInviteAtomic: vi.fn().mockResolvedValue(acceptInviteAtomicResult),
    archiveActiveById: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
    deleteArchivedById: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
    createAtomic: vi.fn(),
    findActive: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    findAllByCreator: vi.fn().mockResolvedValue([]),
    findBestDates: vi.fn().mockResolvedValue([]),
    findById: vi.fn().mockResolvedValue(null),
    findBySlug: vi.fn().mockResolvedValue(makeActiveEvent()),
    updateInviteAtomic: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
    ...overrides,
  };
}

describe("AcceptEventInviteUseCase", () => {
  it("throws when the event does not exist", async () => {
    const useCase = new AcceptEventInviteUseCase(
      makeMockRepo({ findBySlug: vi.fn().mockResolvedValue(null) })
    );

    await expect(
      useCase.execute(
        "missing-event",
        {
          name: "Arthur Silva",
          availabilities: [{ date: "2026-05-03", startHour: 4 }],
        },
        USER_ID
      )
    ).rejects.toThrow(AcceptEventInviteEventNotFoundError);
  });

  it("throws when the event is not active", async () => {
    const useCase = new AcceptEventInviteUseCase(
      makeMockRepo({
        findBySlug: vi.fn().mockResolvedValue(makeArchivedEvent()),
      })
    );

    await expect(
      useCase.execute(
        "my-event",
        {
          name: "Arthur Silva",
          availabilities: [{ date: "2026-05-03", startHour: 4 }],
        },
        USER_ID
      )
    ).rejects.toThrow(AcceptEventInviteEventNotActiveError);
  });

  it("throws when participant name is invalid after slugification", async () => {
    const useCase = new AcceptEventInviteUseCase(makeMockRepo());

    await expect(
      useCase.execute(
        "my-event",
        {
          name: "!!!",
          availabilities: [{ date: "2026-05-03", startHour: 4 }],
        },
        USER_ID,
        NOW
      )
    ).rejects.toThrow(InvalidEventParticipantNameError);
  });

  it("throws when no availabilities are selected", async () => {
    const repo = makeMockRepo();
    const useCase = new AcceptEventInviteUseCase(repo);

    await expect(
      useCase.execute(
        "my-event",
        {
          name: "Arthur Silva",
          availabilities: [],
        },
        USER_ID,
        NOW
      )
    ).rejects.toThrow(InvalidEventAvailabilityError);

    expect(repo.acceptInviteAtomic).not.toHaveBeenCalled();
  });

  it("throws when two hours are selected for the same date", async () => {
    const repo = makeMockRepo();
    const useCase = new AcceptEventInviteUseCase(repo);

    await expect(
      useCase.execute(
        "my-event",
        {
          name: "Arthur Silva",
          availabilities: [
            { date: "2026-05-03", startHour: 4 },
            { date: "2026-05-03", startHour: 5 },
          ],
        },
        USER_ID,
        NOW
      )
    ).rejects.toThrow(InvalidEventAvailabilityError);

    expect(repo.acceptInviteAtomic).not.toHaveBeenCalled();
  });

  it("throws when repository reports duplicate participant name", async () => {
    const useCase = new AcceptEventInviteUseCase(
      makeMockRepo(
        {},
        {
          success: false,
          reason: "duplicate_participant_name",
        }
      )
    );

    await expect(
      useCase.execute(
        "my-event",
        {
          name: "Arthur Silva",
          availabilities: [{ date: "2026-05-03", startHour: 4 }],
        },
        USER_ID,
        NOW
      )
    ).rejects.toThrow(DuplicateEventParticipantNameError);
  });

  it("throws after the event finish instant", async () => {
    const useCase = new AcceptEventInviteUseCase(makeMockRepo());

    await expect(
      useCase.execute(
        "my-event",
        {
          name: "Arthur Silva",
          availabilities: [{ date: "2026-05-03", startHour: 4 }],
        },
        USER_ID,
        AFTER_FINISH
      )
    ).rejects.toThrow(AcceptEventInviteEventNotActiveError);
  });

  it("returns the created participant payload", async () => {
    const repo = makeMockRepo();
    const useCase = new AcceptEventInviteUseCase(repo);

    await expect(
      useCase.execute(
        "my-event",
        {
          name: "Arthur Silva",
          availabilities: [{ date: "2026-05-03", startHour: 4 }],
        },
        USER_ID,
        NOW
      )
    ).resolves.toEqual({
      id: "00000000-0000-0000-0000-000000000020",
      event_id: "00000000-0000-0000-0000-000000000010",
      name: "Arthur Silva",
      slug: "arthur-silva",
      availabilities: [
        {
          date: "2026-05-03",
          start_hour: 4,
          slot_start_at: new Date("2026-05-03T04:00:00.000Z"),
          slot_end_at: new Date("2026-05-03T05:00:00.000Z"),
        },
      ],
    });

    expect(repo.acceptInviteAtomic).toHaveBeenCalledTimes(1);
    expect(repo.acceptInviteAtomic).toHaveBeenCalledWith(
      "00000000-0000-0000-0000-000000000010",
      expect.anything(),
      expect.any(Array),
      USER_ID
    );
  });

  it("returns the accepted participant payload for a repeat user selection", async () => {
    const repo = makeMockRepo(
      {},
      {
        success: true,
        participant: {
          id: "00000000-0000-0000-0000-000000000020",
          eventId: "00000000-0000-0000-0000-000000000010",
          name: "Arthur Silva",
          slug: "arthur-silva",
          userId: USER_ID,
          availabilities: [
            {
              date: "2026-05-04",
              startHour: 10,
              slotStartAt: new Date("2026-05-04T10:00:00.000Z"),
              slotEndAt: new Date("2026-05-04T11:00:00.000Z"),
            },
          ],
        },
      }
    );
    const useCase = new AcceptEventInviteUseCase(repo);

    await expect(
      useCase.execute(
        "my-event",
        {
          name: "Arthur Changed",
          availabilities: [{ date: "2026-05-04", startHour: 10 }],
        },
        USER_ID,
        NOW
      )
    ).resolves.toEqual({
      id: "00000000-0000-0000-0000-000000000020",
      event_id: "00000000-0000-0000-0000-000000000010",
      name: "Arthur Silva",
      slug: "arthur-silva",
      availabilities: [
        {
          date: "2026-05-04",
          start_hour: 10,
          slot_start_at: new Date("2026-05-04T10:00:00.000Z"),
          slot_end_at: new Date("2026-05-04T11:00:00.000Z"),
        },
      ],
    });
  });
});
