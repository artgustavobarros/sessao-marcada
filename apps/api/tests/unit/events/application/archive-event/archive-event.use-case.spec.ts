import { vi } from "vitest";
import {
  ArchiveEventNotFoundError,
  EventNotActiveError,
} from "@/events/application/archive-event/archive-event.errors";
import { ArchiveEventUseCase } from "@/events/application/archive-event/archive-event.use-case";
import { Event } from "@/events/domain/event.entity";
import type {
  ArchiveActiveResult,
  IEventRepository,
} from "@/events/domain/event.repository";
import { EventDateRange } from "@/events/domain/event-date-range.value-object";
import { EventName } from "@/events/domain/event-name.value-object";

const NOW = new Date("2026-04-25T12:00:00.000Z");
const FUTURE_1H = new Date("2026-04-25T13:00:00.000Z");
const FUTURE_2H = new Date("2026-04-26T14:00:00.000Z");
const UUID = "00000000-0000-0000-0000-000000000001";

function makeEvent(): Event {
  return new Event(
    UUID,
    EventName.create("My Cool Event"),
    "my-cool-event",
    EventDateRange.create(FUTURE_1H, FUTURE_2H, NOW),
    NOW
  );
}

function makeMockRepo(
  archiveActiveByIdResult: ArchiveActiveResult = {
    success: true,
    event: makeEvent(),
  }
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
    findById: vi.fn().mockResolvedValue(null),
    findBySlug: vi.fn().mockResolvedValue(null),
    createAtomic: vi.fn(),
    archiveActiveById: vi.fn().mockResolvedValue(archiveActiveByIdResult),
    deleteArchivedById: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
    updateInviteAtomic: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
  };
}

describe("ArchiveEventUseCase", () => {
  it("throws ArchiveEventNotFoundError when repository reports not_found", async () => {
    const useCase = new ArchiveEventUseCase(
      makeMockRepo({ success: false, reason: "not_found" })
    );

    await expect(useCase.execute(UUID)).rejects.toThrow(
      ArchiveEventNotFoundError
    );
  });

  it("throws EventNotActiveError when repository reports not_active", async () => {
    const useCase = new ArchiveEventUseCase(
      makeMockRepo({ success: false, reason: "not_active" })
    );

    await expect(useCase.execute(UUID)).rejects.toThrow(EventNotActiveError);
  });

  it("returns the archived event data when the archive succeeds", async () => {
    const useCase = new ArchiveEventUseCase(makeMockRepo());

    await expect(useCase.execute(UUID)).resolves.toEqual({
      id: UUID,
      name: "My Cool Event",
      slug: "my-cool-event",
      start_date: FUTURE_1H,
      finish_date: FUTURE_2H,
    });
  });
});
