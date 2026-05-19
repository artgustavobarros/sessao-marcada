import { Event } from "../../domain/event.entity";
import type { IEventRepository } from "../../domain/event.repository";
import {
  deriveDateRangeFromOptions,
  validateEventDateTimeOptions,
} from "../../domain/event-date-time-option";
import { EventName } from "../../domain/event-name.value-object";
import { slugify } from "../../domain/slugify";
import type { UpdateEventDto } from "./update-event.dto";
import { UpdateEventNotFoundError } from "./update-event.errors";

export interface UpdateEventResult {
  date_time_options: {
    date: string;
    slot_end_at: Date;
    slot_start_at: Date;
    startHour: number;
  }[];
  finish_date: Date;
  id: string;
  name: string;
  slug: string;
  start_date: Date;
}

export class UpdateEventUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  async execute(
    id: string,
    dto: UpdateEventDto,
    now: Date = new Date()
  ): Promise<UpdateEventResult> {
    const existing = await this.eventRepository.findById(id);

    if (!existing) {
      throw new UpdateEventNotFoundError();
    }

    const name = EventName.create(dto.name);
    const dateTimeOptions = validateEventDateTimeOptions(
      dto.date_time_options,
      now
    );
    const dateRange = deriveDateRangeFromOptions(dateTimeOptions, now);

    const event = new Event(
      existing.id,
      name,
      slugify(dto.name),
      dateRange,
      existing.archivedAt,
      dateTimeOptions,
      existing.creatorUserId
    );
    const result = await this.eventRepository.updateById(event);

    if (!result.success) {
      throw new UpdateEventNotFoundError();
    }

    return {
      id: result.event.id,
      name: result.event.name.toString(),
      slug: result.event.slug,
      start_date: result.event.dateRange.startDate,
      finish_date: result.event.dateRange.finishDate,
      date_time_options: result.event.dateTimeOptions.map((option) => ({
        date: option.date,
        startHour: option.startHour,
        slot_start_at: option.slotStartAt,
        slot_end_at: option.slotEndAt,
      })),
    };
  }
}
