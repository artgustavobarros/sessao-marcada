import type {
  BestDateResult,
  IEventRepository,
} from "../../domain/event.repository";
import { GetBestDatesEventNotFoundError } from "./get-best-dates.errors";

export type GetBestDatesResult = BestDateResult[];

export class GetBestDatesUseCase {
  constructor(private readonly eventRepository: IEventRepository) {}

  async execute(slug: string): Promise<GetBestDatesResult> {
    const event = await this.eventRepository.findBySlug(slug);

    if (!event) {
      throw new GetBestDatesEventNotFoundError();
    }

    return this.eventRepository.findBestDates(event.id);
  }
}
