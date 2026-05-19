import type { IEventRepository } from "../../domain/event.repository";
import {
  DeleteEventNotFoundError,
  EventNotArchivedError,
} from "./delete-event.errors";

export interface DeleteEventResult {
  finish_date: Date;
  id: string;
  name: string;
  slug: string;
  start_date: Date;
}

export class DeleteEventUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  async execute(id: string): Promise<DeleteEventResult> {
    const result = await this.eventRepository.deleteArchivedById(id);

    if (!result.success) {
      if (result.reason === "not_found") {
        throw new DeleteEventNotFoundError();
      }

      throw new EventNotArchivedError();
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
