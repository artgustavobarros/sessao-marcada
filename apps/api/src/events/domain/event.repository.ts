import type { Event } from "./event.entity";
import type { ValidatedEventAvailability } from "./event-availability-slot";
import type { EventParticipantName } from "./event-participant-name.value-object";

export type BestDateTier = "perfect_match" | "day_and_hour" | "day_only";

export interface BestDateResult {
  count: number;
  date: string;
  participants: string[];
  startHour: number | null;
  tier: BestDateTier;
  totalParticipants: number;
}

export interface EventReadProjection extends Event {
  participantsCount: number;
}

export interface CreateAtomicResult {
  event: Event;
  success: true;
}

export interface EventParticipantInvite {
  availabilities: ValidatedEventAvailability[];
  eventId: string;
  id: string;
  name: string;
  slug: string;
  userId: string | null;
}

export type AcceptInviteAtomicResult =
  | { success: true; participant: EventParticipantInvite }
  | {
      success: false;
      reason: "duplicate_participant_name";
    };

export type UpdateInviteAtomicResult =
  | { success: true; participant: EventParticipantInvite }
  | { success: false; reason: "forbidden" | "not_found" };

export type ArchiveActiveResult =
  | { success: true; event: Event }
  | { success: false; reason: "not_found" | "not_active" };

export type DeleteArchivedResult =
  | { success: true; event: Event }
  | { success: false; reason: "not_found" | "not_archived" };

export type UpdateEventResult =
  | { success: true; event: Event }
  | { success: false; reason: "not_found" };

export interface IEventRepository {
  acceptInviteAtomic(
    eventId: string,
    participantName: EventParticipantName,
    availabilities: ValidatedEventAvailability[],
    userId?: string
  ): Promise<AcceptInviteAtomicResult>;
  archiveActiveById(id: string): Promise<ArchiveActiveResult>;
  createAtomic(event: Event): Promise<CreateAtomicResult>;
  deleteArchivedById(id: string): Promise<DeleteArchivedResult>;
  findActive(): Promise<Event | null>;
  findAll(): Promise<EventReadProjection[]>;
  findAllByCreator(creatorUserId: string): Promise<EventReadProjection[]>;
  findBestDates(eventId: string): Promise<BestDateResult[]>;
  findById(id: string): Promise<EventReadProjection | null>;
  findBySlug(slug: string): Promise<EventReadProjection | null>;
  updateById(event: Event): Promise<UpdateEventResult>;
  updateInviteAtomic(
    participantId: string,
    eventId: string,
    availabilities: ValidatedEventAvailability[],
    userId?: string
  ): Promise<UpdateInviteAtomicResult>;
}

export const EVENT_REPOSITORY = Symbol("IEventRepository");
