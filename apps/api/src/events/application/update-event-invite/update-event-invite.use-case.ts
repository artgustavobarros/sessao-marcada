import type { IEventRepository } from "../../domain/event.repository";
import { isEventActiveAtInstant } from "../../domain/event-active-status";
import { validateSelectedEventAvailabilities } from "../../domain/event-availability-slot";
import type { UpdateEventInviteDto } from "./update-event-invite.dto";
import {
  UpdateEventInviteForbiddenError,
  UpdateEventInviteNotActiveError,
  UpdateEventInviteNotFoundError,
} from "./update-event-invite.errors";

export class UpdateEventInviteUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  async execute(
    slug: string,
    dto: UpdateEventInviteDto,
    userId: string,
    now: Date = new Date()
  ) {
    const event = await this.eventRepository.findBySlug(slug);

    if (!event) {
      throw new UpdateEventInviteNotFoundError();
    }

    if (
      !isEventActiveAtInstant(event.archivedAt, event.dateRange.finishDate, now)
    ) {
      throw new UpdateEventInviteNotActiveError();
    }

    const availabilities = validateSelectedEventAvailabilities(
      dto.availabilities,
      event.dateTimeOptions.length > 0 ? event.dateTimeOptions : event.dateRange
    );

    const result = await this.eventRepository.updateInviteAtomic(
      dto.participantId,
      event.id,
      availabilities,
      userId
    );

    if (!result.success) {
      if (result.reason === "forbidden") {
        throw new UpdateEventInviteForbiddenError();
      }
      throw new UpdateEventInviteNotFoundError();
    }

    return {
      id: result.participant.id,
      event_id: result.participant.eventId,
      name: result.participant.name,
      slug: result.participant.slug,
      availabilities: result.participant.availabilities.map((a) => ({
        date: a.date,
        start_hour: a.startHour,
        slot_start_at: a.slotStartAt,
        slot_end_at: a.slotEndAt,
      })),
    };
  }
}
