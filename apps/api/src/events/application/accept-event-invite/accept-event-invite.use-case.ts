import type { IEventRepository } from "../../domain/event.repository";
import { isEventActiveAtInstant } from "../../domain/event-active-status";
import { validateSelectedEventAvailabilities } from "../../domain/event-availability-slot";
import { EventParticipantName } from "../../domain/event-participant-name.value-object";
import type { AcceptEventInviteDto } from "./accept-event-invite.dto";
import {
  AcceptEventInviteEventNotActiveError,
  AcceptEventInviteEventNotFoundError,
  DuplicateEventParticipantNameError,
} from "./accept-event-invite.errors";

export interface AcceptEventInviteResult {
  availabilities: {
    date: string;
    slot_end_at: Date;
    slot_start_at: Date;
    start_hour: number;
  }[];
  event_id: string;
  id: string;
  name: string;
  slug: string;
}

export class AcceptEventInviteUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  async execute(
    slug: string,
    dto: AcceptEventInviteDto,
    userId: string,
    now: Date = new Date()
  ): Promise<AcceptEventInviteResult> {
    const event = await this.eventRepository.findBySlug(slug);

    if (!event) {
      throw new AcceptEventInviteEventNotFoundError();
    }

    if (
      !isEventActiveAtInstant(event.archivedAt, event.dateRange.finishDate, now)
    ) {
      throw new AcceptEventInviteEventNotActiveError();
    }

    const participantName = EventParticipantName.create(dto.name);
    const availabilities = validateSelectedEventAvailabilities(
      dto.availabilities,
      event.dateTimeOptions.length > 0 ? event.dateTimeOptions : event.dateRange
    );

    const result = await this.eventRepository.acceptInviteAtomic(
      event.id,
      participantName,
      availabilities,
      userId
    );

    if (!result.success) {
      throw new DuplicateEventParticipantNameError();
    }

    return {
      id: result.participant.id,
      event_id: result.participant.eventId,
      name: result.participant.name,
      slug: result.participant.slug,
      availabilities: result.participant.availabilities.map((availability) => ({
        date: availability.date,
        start_hour: availability.startHour,
        slot_start_at: availability.slotStartAt,
        slot_end_at: availability.slotEndAt,
      })),
    };
  }
}
