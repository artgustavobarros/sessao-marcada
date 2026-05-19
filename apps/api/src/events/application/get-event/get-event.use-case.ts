import type {
  EventReadProjection,
  IEventRepository,
} from "../../domain/event.repository";
import { isEventActiveAtInstant } from "../../domain/event-active-status";
import { EventNotFoundError } from "./get-event.errors";

export interface GetEventResult {
  date_time_options: {
    date: string;
    slot_end_at: Date;
    slot_start_at: Date;
    startHour: number;
  }[];
  finish_date: Date;
  id: string;
  name: string;
  participants_count: number;
  slug: string;
  start_date: Date;
  status: "active" | "archived" | "finished";
}

function toGetEventResult(
  event: EventReadProjection,
  now: Date = new Date()
): GetEventResult {
  let status: GetEventResult["status"] = "finished";

  if (event.archivedAt) {
    status = "archived";
  } else if (
    isEventActiveAtInstant(event.archivedAt, event.dateRange.finishDate, now)
  ) {
    status = "active";
  }

  return {
    id: event.id,
    name: event.name.toString(),
    slug: event.slug,
    start_date: event.dateRange.startDate,
    finish_date: event.dateRange.finishDate,
    date_time_options: event.dateTimeOptions.map((option) => ({
      date: option.date,
      startHour: option.startHour,
      slot_start_at: option.slotStartAt,
      slot_end_at: option.slotEndAt,
    })),
    participants_count: event.participantsCount,
    status,
  };
}

export class GetAllEventsUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  async execute(creatorUserId: string): Promise<GetEventResult[]> {
    const events = await this.eventRepository.findAllByCreator(creatorUserId);
    return events.map((event) => toGetEventResult(event));
  }
}

export class GetEventByIdUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  async execute(id: string): Promise<GetEventResult> {
    const event = await this.eventRepository.findById(id);
    if (!event) {
      throw new EventNotFoundError();
    }
    return toGetEventResult(event);
  }
}

export class GetEventBySlugUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  async execute(slug: string): Promise<GetEventResult> {
    const event = await this.eventRepository.findBySlug(slug);
    if (!event) {
      throw new EventNotFoundError();
    }
    return toGetEventResult(event);
  }
}
