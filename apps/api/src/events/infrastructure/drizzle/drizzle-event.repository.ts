import { Inject, Injectable } from "@nestjs/common";
import { and, eq, inArray, sql } from "drizzle-orm";
import { DRIZZLE, type DrizzleDb } from "../../../database/database.module";
import { Event } from "../../domain/event.entity";
import type {
  AcceptInviteAtomicResult,
  ArchiveActiveResult,
  BestDateResult,
  CreateAtomicResult,
  DeleteArchivedResult,
  EventParticipantInvite,
  EventReadProjection,
  IEventRepository,
  UpdateInviteAtomicResult,
  UpdateEventResult,
} from "../../domain/event.repository";
import type { ValidatedEventAvailability } from "../../domain/event-availability-slot";
import type { EventDateTimeOption } from "../../domain/event-date-time-option";
import { EventDateRange } from "../../domain/event-date-range.value-object";
import { EventName } from "../../domain/event-name.value-object";
import type { EventParticipantName } from "../../domain/event-participant-name.value-object";
import {
  eventDateTimeOptions,
  eventParticipantAvailabilities,
  eventParticipants,
  events,
} from "./event.schema";

function activeEventSql() {
  return sql`${events.archivedAt} IS NULL AND ${events.finishDate} > NOW()`;
}

@Injectable()
export class DrizzleEventRepository implements IEventRepository {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async findBestDates(eventId: string): Promise<BestDateResult[]> {
    const totalResult = await this.db.execute(sql`
      SELECT COUNT(id)::int AS total
      FROM event_participants
      WHERE event_id = ${eventId}
    `);
    const totalParticipants = Number((totalResult as any[])[0]?.total ?? 0);

    if (totalParticipants === 0) return [];

    const slotRows = await this.db.execute(sql`
      SELECT
        a.availability_date,
        a.start_hour,
        COUNT(*)::int AS slot_count,
        array_agg(p.name ORDER BY p.name) AS participant_names
      FROM event_participant_availabilities a
      JOIN event_participants p ON a.participant_id = p.id
      WHERE a.event_id = ${eventId}
      GROUP BY a.availability_date, a.start_hour
      ORDER BY slot_count DESC, a.availability_date ASC, a.start_hour ASC
    `);

    const dateRows = await this.db.execute(sql`
      SELECT
        a.availability_date,
        COUNT(DISTINCT a.participant_id)::int AS date_count,
        array_agg(p.name ORDER BY p.name) AS participant_names
      FROM event_participant_availabilities a
      JOIN event_participants p ON a.participant_id = p.id
      WHERE a.event_id = ${eventId}
      GROUP BY a.availability_date
      ORDER BY date_count DESC, a.availability_date ASC
    `);

    const tier1: BestDateResult[] = [];
    const tier2: BestDateResult[] = [];
    const tier3: BestDateResult[] = [];
    const datesWithSharedSlot = new Set<string>();

    for (const row of slotRows as any[]) {
      const count = Number(row.slot_count);
      const date: string = row.availability_date;
      const participants: string[] = row.participant_names ?? [];
      if (count === totalParticipants) {
        tier1.push({ date, startHour: row.start_hour, count, totalParticipants, participants, tier: "perfect_match" });
        datesWithSharedSlot.add(date);
      } else if (count >= 2) {
        tier2.push({ date, startHour: row.start_hour, count, totalParticipants, participants, tier: "day_and_hour" });
        datesWithSharedSlot.add(date);
      }
    }

    for (const row of dateRows as any[]) {
      const date: string = row.availability_date;
      if (!datesWithSharedSlot.has(date)) {
        tier3.push({ date, startHour: null, count: Number(row.date_count), totalParticipants, participants: row.participant_names ?? [], tier: "day_only" });
      }
    }

    return [...tier1, ...tier2, ...tier3];
  }

  async updateInviteAtomic(
    participantId: string,
    eventId: string,
    availabilities: ValidatedEventAvailability[],
    userId?: string
  ): Promise<UpdateInviteAtomicResult> {
    return this.db.transaction(async (tx) => {
      const [participantRow] = await tx
        .select()
        .from(eventParticipants)
        .where(
          and(
            eq(eventParticipants.id, participantId),
            eq(eventParticipants.eventId, eventId)
          )
        )
        .limit(1);

      if (!participantRow) {
        return { success: false as const, reason: "not_found" };
      }

      if (userId && participantRow.userId !== userId) {
        return { success: false as const, reason: "forbidden" };
      }

      await tx
        .delete(eventParticipantAvailabilities)
        .where(eq(eventParticipantAvailabilities.participantId, participantId));

      const availabilityRows =
        availabilities.length === 0
          ? []
          : await tx
              .insert(eventParticipantAvailabilities)
              .values(
                availabilities.map((availability) => ({
                  participantId: participantRow.id,
                  eventId,
                  availabilityDate: availability.date,
                  startHour: availability.startHour,
                  slotStartAt: availability.slotStartAt,
                  slotEndAt: availability.slotEndAt,
                }))
              )
              .returning();

      const participant: EventParticipantInvite = {
        id: participantRow.id,
        eventId: participantRow.eventId,
        name: participantRow.name,
        slug: participantRow.slug,
        userId: participantRow.userId,
        availabilities: availabilityRows.map((row) => ({
          date: row.availabilityDate,
          startHour: row.startHour,
          slotStartAt: new Date(row.slotStartAt),
          slotEndAt: new Date(row.slotEndAt),
        })),
      };

      return { success: true as const, participant };
    });
  }

  async acceptInviteAtomic(
    eventId: string,
    participantName: EventParticipantName,
    availabilities: ValidatedEventAvailability[],
    userId?: string
  ): Promise<AcceptInviteAtomicResult> {
    try {
      return await this.db.transaction(async (tx) => {
        const [existingParticipantRow] = userId
          ? await tx
              .select()
              .from(eventParticipants)
              .where(
                and(
                  eq(eventParticipants.eventId, eventId),
                  eq(eventParticipants.userId, userId)
                )
              )
              .limit(1)
          : [];

        const participantRow =
          existingParticipantRow ??
          (
            await tx
              .insert(eventParticipants)
              .values({
                eventId,
                userId,
                name: participantName.toString(),
                slug: participantName.toSlug(),
              })
              .returning()
          )[0];

        if (existingParticipantRow) {
          await tx
            .delete(eventParticipantAvailabilities)
            .where(
              eq(eventParticipantAvailabilities.participantId, participantRow.id)
            );
        }

        const availabilityRows =
          availabilities.length === 0
            ? []
            : await tx
                .insert(eventParticipantAvailabilities)
                .values(
                  availabilities.map((availability) => ({
                    participantId: participantRow.id,
                    eventId,
                    availabilityDate: availability.date,
                    startHour: availability.startHour,
                    slotStartAt: availability.slotStartAt,
                    slotEndAt: availability.slotEndAt,
                  }))
                )
                .returning();

        return {
          success: true as const,
          participant: {
            id: participantRow.id,
            eventId: participantRow.eventId,
            name: participantRow.name,
            slug: participantRow.slug,
            userId: participantRow.userId,
            availabilities: availabilityRows.map((availabilityRow) => ({
              date: availabilityRow.availabilityDate,
              startHour: availabilityRow.startHour,
              slotStartAt: new Date(availabilityRow.slotStartAt),
              slotEndAt: new Date(availabilityRow.slotEndAt),
            })),
          },
        };
      });
    } catch (error) {
      const isUniqueViolation = (e: unknown) =>
        e instanceof Error && "code" in e && (e as any).code === "23505";
      const constraint =
        (error as any)?.constraint ?? (error as any)?.cause?.constraint;

      if (isUniqueViolation(error) || isUniqueViolation((error as any)?.cause)) {
        const duplicateUserRows = userId
          ? await this.db
              .select({ id: eventParticipants.id })
              .from(eventParticipants)
              .where(
                and(
                  eq(eventParticipants.eventId, eventId),
                  eq(eventParticipants.userId, userId)
                )
              )
              .limit(1)
          : [];

        if (
          constraint === "event_participants_event_id_user_id_unique" ||
          duplicateUserRows.length > 0
        ) {
          return this.acceptInviteAtomic(
            eventId,
            participantName,
            availabilities,
            userId
          );
        }

        return { success: false, reason: "duplicate_participant_name" };
      }

      throw error;
    }
  }

  async findActive(): Promise<Event | null> {
    const rows = await this.db
      .select()
      .from(events)
      .where(activeEventSql())
      .limit(1);

    if (!rows[0]) {
      return null;
    }

    const optionsByEventId = await this.findOptionsByEventIds([rows[0].id]);
    return this.toDomain(rows[0], optionsByEventId.get(rows[0].id) ?? []);
  }

  async findAll(): Promise<EventReadProjection[]> {
    const rows = await this.db
      .select({
        id: events.id,
        name: events.name,
        slug: events.slug,
        creatorUserId: events.creatorUserId,
        startDate: events.startDate,
        finishDate: events.finishDate,
        archivedAt: events.archivedAt,
        createdAt: events.createdAt,
        participantsCount: sql<number>`COUNT(DISTINCT ${eventParticipantAvailabilities.participantId})::int`,
      })
      .from(events)
      .leftJoin(
        eventParticipantAvailabilities,
        eq(eventParticipantAvailabilities.eventId, events.id)
      )
      .groupBy(events.id)
      .orderBy(sql`${events.startDate} DESC`, sql`${events.createdAt} DESC`);

    const optionsByEventId = await this.findOptionsByEventIds(
      rows.map((row) => row.id)
    );

    return rows.map((row) =>
      this.toReadProjection(row, optionsByEventId.get(row.id) ?? [])
    );
  }

  async findAllByCreator(creatorUserId: string): Promise<EventReadProjection[]> {
    const rows = await this.db
      .select({
        id: events.id,
        name: events.name,
        slug: events.slug,
        creatorUserId: events.creatorUserId,
        startDate: events.startDate,
        finishDate: events.finishDate,
        archivedAt: events.archivedAt,
        createdAt: events.createdAt,
        participantsCount: sql<number>`COUNT(DISTINCT ${eventParticipantAvailabilities.participantId})::int`,
      })
      .from(events)
      .leftJoin(
        eventParticipantAvailabilities,
        eq(eventParticipantAvailabilities.eventId, events.id)
      )
      .where(eq(events.creatorUserId, creatorUserId))
      .groupBy(events.id)
      .orderBy(sql`${events.startDate} DESC`, sql`${events.createdAt} DESC`);

    const optionsByEventId = await this.findOptionsByEventIds(
      rows.map((row) => row.id)
    );

    return rows.map((row) =>
      this.toReadProjection(row, optionsByEventId.get(row.id) ?? [])
    );
  }

  async findById(id: string): Promise<EventReadProjection | null> {
    const uuidRe =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRe.test(id)) {
      return null;
    }

    const rows = await this.db
      .select({
        id: events.id,
        name: events.name,
        slug: events.slug,
        creatorUserId: events.creatorUserId,
        startDate: events.startDate,
        finishDate: events.finishDate,
        archivedAt: events.archivedAt,
        createdAt: events.createdAt,
        participantsCount: sql<number>`COUNT(DISTINCT ${eventParticipantAvailabilities.participantId})::int`,
      })
      .from(events)
      .leftJoin(
        eventParticipantAvailabilities,
        eq(eventParticipantAvailabilities.eventId, events.id)
      )
      .where(eq(events.id, id))
      .groupBy(events.id)
      .limit(1);

    if (!rows[0]) {
      return null;
    }

    const optionsByEventId = await this.findOptionsByEventIds([rows[0].id]);
    return this.toReadProjection(
      rows[0],
      optionsByEventId.get(rows[0].id) ?? []
    );
  }

  async findBySlug(slug: string): Promise<EventReadProjection | null> {
    const rows = await this.db
      .select({
        id: events.id,
        name: events.name,
        slug: events.slug,
        creatorUserId: events.creatorUserId,
        startDate: events.startDate,
        finishDate: events.finishDate,
        archivedAt: events.archivedAt,
        createdAt: events.createdAt,
        participantsCount: sql<number>`COUNT(DISTINCT ${eventParticipantAvailabilities.participantId})::int`,
      })
      .from(events)
      .leftJoin(
        eventParticipantAvailabilities,
        eq(eventParticipantAvailabilities.eventId, events.id)
      )
      .where(eq(events.slug, slug))
      .groupBy(events.id)
      .limit(1);

    if (!rows[0]) {
      return null;
    }

    const optionsByEventId = await this.findOptionsByEventIds([rows[0].id]);
    return this.toReadProjection(
      rows[0],
      optionsByEventId.get(rows[0].id) ?? []
    );
  }

  async createAtomic(event: Event): Promise<CreateAtomicResult> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(events)
        .values({
          id: event.id,
          name: event.name.toString(),
          slug: event.slug,
          creatorUserId: event.creatorUserId,
          startDate: event.dateRange.startDate,
          finishDate: event.dateRange.finishDate,
          archivedAt: event.archivedAt,
        })
        .returning();

      if (event.dateTimeOptions.length > 0) {
        await tx.insert(eventDateTimeOptions).values(
          event.dateTimeOptions.map((option) => ({
            eventId: row.id,
            optionDate: option.date,
            startHour: option.startHour,
            slotStartAt: option.slotStartAt,
            slotEndAt: option.slotEndAt,
          }))
        );
      }

      return {
        success: true as const,
        event: this.toDomain(row, event.dateTimeOptions),
      };
    });
  }

  async updateById(event: Event): Promise<UpdateEventResult> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(events)
        .set({
          name: event.name.toString(),
          slug: event.slug,
          startDate: event.dateRange.startDate,
          finishDate: event.dateRange.finishDate,
        })
        .where(eq(events.id, event.id))
        .returning();

      if (!row) {
        return { success: false as const, reason: "not_found" };
      }

      await tx
        .delete(eventDateTimeOptions)
        .where(eq(eventDateTimeOptions.eventId, event.id));

      if (event.dateTimeOptions.length > 0) {
        await tx.insert(eventDateTimeOptions).values(
          event.dateTimeOptions.map((option) => ({
            eventId: row.id,
            optionDate: option.date,
            startHour: option.startHour,
            slotStartAt: option.slotStartAt,
            slotEndAt: option.slotEndAt,
          }))
        );
      }

      return {
        success: true as const,
        event: this.toDomain(row, event.dateTimeOptions),
      };
    });
  }

  async archiveActiveById(id: string): Promise<ArchiveActiveResult> {
    const uuidRe =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRe.test(id)) {
      return { success: false, reason: "not_found" };
    }

    return this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(events)
        .set({ archivedAt: sql`NOW()` })
        .where(sql`${events.id} = ${id} AND ${activeEventSql()}`)
        .returning();

      if (updated) {
        return {
          success: true as const,
          event: this.toDomain(updated),
        };
      }

      const rows = await tx
        .select({ id: events.id })
        .from(events)
        .where(eq(events.id, id))
        .limit(1);

      if (rows.length === 0) {
        return { success: false as const, reason: "not_found" };
      }

      return { success: false as const, reason: "not_active" };
    });
  }

  async deleteArchivedById(id: string): Promise<DeleteArchivedResult> {
    const uuidRe =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRe.test(id)) {
      return { success: false, reason: "not_found" };
    }

    return this.db.transaction(async (tx) => {
      const [deleted] = await tx
        .delete(events)
        .where(sql`${events.id} = ${id} AND ${events.archivedAt} IS NOT NULL`)
        .returning();

      if (deleted) {
        return { success: true as const, event: this.toDomain(deleted) };
      }

      const rows = await tx
        .select({ id: events.id })
        .from(events)
        .where(eq(events.id, id))
        .limit(1);

      if (rows.length === 0) {
        return { success: false as const, reason: "not_found" };
      }

      return { success: false as const, reason: "not_archived" };
    });
  }

  private async findOptionsByEventIds(
    eventIds: string[]
  ): Promise<Map<string, EventDateTimeOption[]>> {
    const byEventId = new Map<string, EventDateTimeOption[]>();

    if (eventIds.length === 0) {
      return byEventId;
    }

    const rows = await this.db
      .select()
      .from(eventDateTimeOptions)
      .where(inArray(eventDateTimeOptions.eventId, eventIds))
      .orderBy(
        eventDateTimeOptions.eventId,
        eventDateTimeOptions.optionDate,
        eventDateTimeOptions.startHour
      );

    for (const row of rows) {
      const options = byEventId.get(row.eventId) ?? [];
      options.push({
        date: row.optionDate,
        startHour: row.startHour,
        slotStartAt: new Date(row.slotStartAt),
        slotEndAt: new Date(row.slotEndAt),
      });
      byEventId.set(row.eventId, options);
    }

    return byEventId;
  }

  private toDomain(
    row: typeof events.$inferSelect,
    dateTimeOptions: EventDateTimeOption[] = []
  ): Event {
    const name = EventName.create(row.name);
    const dateRange = EventDateRange.reconstitute(
      new Date(row.startDate),
      new Date(row.finishDate)
    );
    return new Event(
      row.id,
      name,
      row.slug,
      dateRange,
      row.archivedAt ? new Date(row.archivedAt) : null,
      dateTimeOptions,
      row.creatorUserId
    );
  }

  private toReadProjection(
    row: typeof events.$inferSelect & { participantsCount: number },
    dateTimeOptions: EventDateTimeOption[] = []
  ): EventReadProjection {
    return Object.assign(this.toDomain(row, dateTimeOptions), {
      participantsCount: Number(row.participantsCount),
    });
  }
}
