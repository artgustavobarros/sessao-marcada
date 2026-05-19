import type { EventDateRange } from "./event-date-range.value-object";
import type { EventDateTimeOption } from "./event-date-time-option";
import type { EventName } from "./event-name.value-object";

export class Event {
  readonly archivedAt: Date | null;
  readonly creatorUserId: string | null;
  readonly dateTimeOptions: EventDateTimeOption[];
  readonly id: string;
  readonly name: EventName;
  readonly slug: string;
  readonly dateRange: EventDateRange;

  constructor(
    id: string,
    name: EventName,
    slug: string,
    dateRange: EventDateRange,
    archivedAt: Date | null = null,
    dateTimeOptions: EventDateTimeOption[] = [],
    creatorUserId: string | null = null
  ) {
    this.id = id;
    this.name = name;
    this.slug = slug;
    this.dateRange = dateRange;
    this.archivedAt = archivedAt;
    this.dateTimeOptions = dateTimeOptions;
    this.creatorUserId = creatorUserId;
  }
}
