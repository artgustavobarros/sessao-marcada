import type { IEventRepository } from "../../domain/event.repository";
import {
  ArchiveEventNotFoundError,
  EventNotActiveError,
} from "./archive-event.errors";

export interface ArchiveEventResult {
  finish_date: Date;
  id: string;
  name: string;
  slug: string;
  start_date: Date;
}

export class ArchiveEventUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  async execute(id: string): Promise<ArchiveEventResult> {
    const result = await this.eventRepository.archiveActiveById(id);

    if (!result.success) {
      if (result.reason === "not_found") {
        throw new ArchiveEventNotFoundError();
      }

      throw new EventNotActiveError();
    }

    return {
      id: result.event.id,
      name: result.event.name.toString(),
      slug: result.event.slug,
      start_date: result.event.dateRange.startDate,
      finish_date: result.event.dateRange.finishDate,
    };
  }
}
