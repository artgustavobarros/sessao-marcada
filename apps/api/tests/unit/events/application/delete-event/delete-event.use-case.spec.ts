import { vi } from "vitest";
import {
  DeleteEventNotFoundError,
  EventNotArchivedError,
} from "@/events/application/delete-event/delete-event.errors";
import { DeleteEventUseCase } from "@/events/application/delete-event/delete-event.use-case";
import { Event } from "@/events/domain/event.entity";
import type {
  DeleteArchivedResult,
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
  deleteArchivedByIdResult: DeleteArchivedResult = {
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
    archiveActiveById: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
    deleteArchivedById: vi.fn().mockResolvedValue(deleteArchivedByIdResult),
    updateInviteAtomic: vi.fn().mockResolvedValue({
      success: false,
      reason: "not_found",
    }),
  };
}

describe("DeleteEventUseCase", () => {
  it("throws DeleteEventNotFoundError when repository reports not_found", async () => {
    const useCase = new DeleteEventUseCase(
      makeMockRepo({ success: false, reason: "not_found" })
    );

    await expect(useCase.execute(UUID)).rejects.toThrow(
      DeleteEventNotFoundError
    );
  });

  it("throws EventNotArchivedError when repository reports not_archived", async () => {
    const useCase = new DeleteEventUseCase(
      makeMockRepo({ success: false, reason: "not_archived" })
    );

    await expect(useCase.execute(UUID)).rejects.toThrow(EventNotArchivedError);
  });

  it("returns the deleted event data when the delete succeeds", async () => {
    const useCase = new DeleteEventUseCase(makeMockRepo());

    await expect(useCase.execute(UUID)).resolves.toEqual({
      id: UUID,
      name: "My Cool Event",
      slug: "my-cool-event",
      start_date: FUTURE_1H,
      finish_date: FUTURE_2H,
    });
  });
});
