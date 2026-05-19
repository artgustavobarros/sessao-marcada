import { randomUUID } from "node:crypto";
import { Event } from "../../domain/event.entity";
import type { IEventRepository } from "../../domain/event.repository";
import { getEventDayAvailabilityOptions } from "../../domain/event-availability-slot";
import { EventDateRange } from "../../domain/event-date-range.value-object";
import type { EventDateTimeOption } from "../../domain/event-date-time-option";
import {
  deriveDateRangeFromOptions,
  validateEventDateTimeOptions,
} from "../../domain/event-date-time-option";
import { EventName } from "../../domain/event-name.value-object";
import { slugify } from "../../domain/slugify";
import type { CreateEventDto } from "./create-event.dto";

export interface CreateEventResult {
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

export class CreateEventUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  private buildLegacyOptions(dateRange: EventDateRange): EventDateTimeOption[] {
    return getEventDayAvailabilityOptions(dateRange).flatMap((option) =>
      option.startHours.map((startHour): EventDateTimeOption => {
        const slotStartAt = new Date(`${option.date}T00:00:00.000Z`);
        slotStartAt.setUTCHours(startHour, 0, 0, 0);
        return {
          date: option.date,
          startHour,
          slotStartAt,
          slotEndAt: new Date(slotStartAt.getTime() + 60 * 60 * 1000),
        };
      })
    );
  }

  async execute(
    dto: CreateEventDto,
    creatorUserId: string,
    now: Date = new Date()
  ): Promise<CreateEventResult> {
    const name = EventName.create(dto.name);
    const dateTimeOptions = dto.date_time_options
      ? validateEventDateTimeOptions(dto.date_time_options, now)
      : this.buildLegacyOptions(
          EventDateRange.create(
            new Date(dto.start_date as string),
            new Date(dto.finish_date as string),
            now
          )
        );
    const dateRange = deriveDateRangeFromOptions(dateTimeOptions, now);

    const event = new Event(
      randomUUID(),
      name,
      slugify(dto.name),
      dateRange,
      null,
      dateTimeOptions,
      creatorUserId
    );
    const result = await this.eventRepository.createAtomic(event);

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
