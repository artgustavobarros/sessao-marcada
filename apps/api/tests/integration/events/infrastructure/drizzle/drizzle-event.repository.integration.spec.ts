import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { Event } from "@/events/domain/event.entity";
import { EventDateRange } from "@/events/domain/event-date-range.value-object";
import {
  type EventDateTimeOption,
  validateEventDateTimeOptions,
} from "@/events/domain/event-date-time-option";
import { EventName } from "@/events/domain/event-name.value-object";
import { EventParticipantName } from "@/events/domain/event-participant-name.value-object";
import { DrizzleEventRepository } from "@/events/infrastructure/drizzle/drizzle-event.repository";
import * as schema from "@/events/infrastructure/drizzle/event.schema";

const DATABASE_URL = process.env.DATABASE_URL ?? "";

const NOW = new Date("2099-04-25T12:00:00.000Z");
const FUTURE_1H = new Date("2099-04-26T13:00:00.000Z");
const FUTURE_2H = new Date("2099-04-26T14:00:00.000Z");
const FUTURE_3H = new Date("2099-04-26T15:00:00.000Z");
const EVENT_FINISH = new Date("2099-04-27T14:00:00.000Z");

const UUID = {
  A: "00000000-0000-0000-0000-000000000001",
  B: "00000000-0000-0000-0000-000000000002",
  C: "00000000-0000-0000-0000-000000000003",
  D: "00000000-0000-0000-0000-000000000004",
  E: "00000000-0000-0000-0000-000000000005",
  F: "00000000-0000-0000-0000-000000000006",
  G: "00000000-0000-0000-0000-000000000007",
  H: "00000000-0000-0000-0000-000000000008",
  I: "00000000-0000-0000-0000-000000000009",
};

function makeEvent(
  id: string,
  start = FUTURE_1H,
  finish = EVENT_FINISH,
  dateTimeOptions: EventDateTimeOption[] = [],
  creatorUserId: string | null = null
): Event {
  return new Event(
    id,
    EventName.create("Test Event"),
    "test-event",
    EventDateRange.create(start, finish, NOW),
    null,
    dateTimeOptions,
    creatorUserId
  );
}

async function createSchema(db: ReturnType<typeof drizzle<typeof schema>>) {
  await db.execute(sql`
    DROP TABLE IF EXISTS event_participant_availabilities;
    DROP TABLE IF EXISTS event_date_time_options;
    DROP TABLE IF EXISTS event_participants;
    DROP TABLE IF EXISTS refresh_tokens;
    DROP TABLE IF EXISTS events;
    DROP TABLE IF EXISTS users;
    CREATE TABLE users (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name varchar(120) NOT NULL,
      email varchar(320) NOT NULL,
      password_hash varchar(255) NOT NULL,
      role varchar(20) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT users_email_unique UNIQUE (email)
    );
    CREATE TABLE events (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name varchar(60) NOT NULL,
      slug varchar(80) NOT NULL,
      creator_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      start_date timestamptz NOT NULL,
      finish_date timestamptz NOT NULL,
      archived_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE event_participants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      user_id uuid REFERENCES users(id) ON DELETE SET NULL,
      name varchar(120) NOT NULL,
      slug varchar(60) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT event_participants_event_id_slug_unique UNIQUE (event_id, slug)
    );
    CREATE UNIQUE INDEX event_participants_event_id_user_id_unique
      ON event_participants (event_id, user_id)
      WHERE user_id IS NOT NULL;
    CREATE TABLE event_date_time_options (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      option_date date NOT NULL,
      start_hour integer NOT NULL,
      slot_start_at timestamptz NOT NULL,
      slot_end_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT event_date_time_options_event_id_date_hour_unique UNIQUE (event_id, option_date, start_hour)
    );
    CREATE TABLE refresh_tokens (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_id uuid NOT NULL,
      token_hash varchar(64) NOT NULL,
      expires_at timestamptz NOT NULL,
      revoked_at timestamptz,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT refresh_tokens_token_id_unique UNIQUE (token_id),
      CONSTRAINT refresh_tokens_token_hash_unique UNIQUE (token_hash)
    );
    CREATE TABLE event_participant_availabilities (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      participant_id uuid NOT NULL REFERENCES event_participants(id) ON DELETE CASCADE,
      event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
      availability_date date NOT NULL,
      start_hour integer NOT NULL,
      slot_start_at timestamptz NOT NULL,
      slot_end_at timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT event_participant_availabilities_participant_id_date_unique UNIQUE (participant_id, availability_date)
    )
  `);
}

describe("DrizzleEventRepository (integration)", () => {
  let client: ReturnType<typeof postgres>;
  let db: ReturnType<typeof drizzle<typeof schema>>;
  let repo: DrizzleEventRepository;

  beforeAll(async () => {
    client = postgres(DATABASE_URL);
    db = drizzle(client, { schema });
    await createSchema(db);
  });

  beforeEach(async () => {
    await db.execute(
      sql`TRUNCATE TABLE event_participant_availabilities, event_date_time_options, event_participants, refresh_tokens, users, events CASCADE`
    );
    repo = new DrizzleEventRepository(db as any);
  });

  afterAll(async () => {
    await client.end();
  });

  describe("findActive", () => {
    it("returns null when no events exist", async () => {
      expect(await repo.findActive()).toBeNull();
    });

    it("returns null when only past events exist", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date)
        VALUES (gen_random_uuid(), 'Past', 'past', NOW() - interval '2 days', NOW() - interval '1 day')
      `);
      expect(await repo.findActive()).toBeNull();
    });

    it("returns null when finish timestamp passed earlier today", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date)
        VALUES (${UUID.I}, 'Today', 'today', NOW() - interval '2 hours', NOW() - interval '1 hour')
      `);

      const found = await repo.findActive();

      expect(found).toBeNull();
    });

    it("returns event when active event exists", async () => {
      const event = makeEvent(UUID.A);
      await repo.createAtomic(event);
      const found = await repo.findActive();
      expect(found).not.toBeNull();
      expect(found?.name.toString()).toBe("Test Event");
    });

    it("returns null when only archived future events exist", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date, archived_at)
        VALUES (${UUID.B}, 'Archived', 'archived', NOW() + interval '1 hour', NOW() + interval '2 hours', NOW())
      `);

      expect(await repo.findActive()).toBeNull();
    });
  });

  describe("findById", () => {
    it("returns null when event does not exist", async () => {
      expect(await repo.findById(UUID.A)).toBeNull();
    });

    it("returns event when found by id", async () => {
      const event = makeEvent(UUID.A);
      await repo.createAtomic(event);
      const found = await repo.findById(UUID.A);
      expect(found).not.toBeNull();
      expect(found?.id).toBe(UUID.A);
      expect(found?.slug).toBe("test-event");
      expect(found?.participantsCount).toBe(0);
    });

    it("returns null for unknown uuid", async () => {
      const event = makeEvent(UUID.A);
      await repo.createAtomic(event);
      expect(await repo.findById(UUID.B)).toBeNull();
    });

    it("counts distinct participants with submitted availability choices", async () => {
      await repo.createAtomic(makeEvent(UUID.A));
      await repo.acceptInviteAtomic(
        UUID.A,
        EventParticipantName.create("Arthur Silva"),
        [
          {
            date: "2099-04-26",
            startHour: 13,
            slotStartAt: FUTURE_1H,
            slotEndAt: FUTURE_2H,
          },
          {
            date: "2099-04-27",
            startHour: 13,
            slotStartAt: new Date("2099-04-27T13:00:00.000Z"),
            slotEndAt: new Date("2099-04-27T14:00:00.000Z"),
          },
        ]
      );
      await repo.acceptInviteAtomic(
        UUID.A,
        EventParticipantName.create("Bruna Silva"),
        [
          {
            date: "2099-04-26",
            startHour: 13,
            slotStartAt: FUTURE_1H,
            slotEndAt: FUTURE_2H,
          },
        ]
      );

      const found = await repo.findById(UUID.A);

      expect(found?.participantsCount).toBe(2);
    });
  });

  describe("findAll", () => {
    it("returns empty array when no events exist", async () => {
      expect(await repo.findAll()).toEqual([]);
    });

    it("returns all persisted events", async () => {
      await repo.createAtomic(makeEvent(UUID.A, FUTURE_1H, EVENT_FINISH));
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date)
        VALUES (${UUID.B}, 'Past Event', 'past-event', NOW() - interval '2 days', NOW() - interval '1 day')
      `);

      const found = await repo.findAll();

      expect(found).toHaveLength(2);
      expect(found.map((event) => event.id)).toEqual([UUID.A, UUID.B]);
      expect(found.map((event) => event.participantsCount)).toEqual([0, 0]);
    });

    it("returns participant counts for listed events", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date)
        VALUES
          (${UUID.A}, 'First Event', 'first-event', NOW() + interval '1 hour', NOW() + interval '2 hours'),
          (${UUID.B}, 'Second Event', 'second-event', NOW() + interval '3 hours', NOW() + interval '4 hours')
      `);
      await repo.acceptInviteAtomic(
        UUID.A,
        EventParticipantName.create("Arthur Silva"),
        [
          {
            date: "2099-04-26",
            startHour: 13,
            slotStartAt: FUTURE_1H,
            slotEndAt: FUTURE_2H,
          },
        ]
      );

      const found = await repo.findAll();

      expect(found.map((event) => [event.id, event.participantsCount])).toEqual(
        [
          [UUID.B, 0],
          [UUID.A, 1],
        ]
      );
    });

    it("includes past and active events", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date)
        VALUES (${UUID.C}, 'Past Event', 'past-event', NOW() - interval '2 days', NOW() - interval '1 day')
      `);
      await repo.createAtomic(makeEvent(UUID.D, FUTURE_1H, EVENT_FINISH));

      const found = await repo.findAll();

      expect(found.map((event) => event.slug)).toEqual([
        "test-event",
        "past-event",
      ]);
    });

    it("orders events by start date desc, then created date desc", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date, created_at)
        VALUES
          (${UUID.E}, 'Older Same Start', 'older-same-start', '2099-04-26T15:00:00.000Z', '2099-04-26T16:00:00.000Z', '2099-04-26T10:00:00.000Z'),
          (${UUID.F}, 'Newer Same Start', 'newer-same-start', '2099-04-26T15:00:00.000Z', '2099-04-26T17:00:00.000Z', '2099-04-26T11:00:00.000Z'),
          (${UUID.G}, 'Latest Start', 'latest-start', '2099-04-26T18:00:00.000Z', '2099-04-26T19:00:00.000Z', '2099-04-26T09:00:00.000Z')
      `);

      const found = await repo.findAll();

      expect(found.map((event) => event.slug)).toEqual([
        "latest-start",
        "newer-same-start",
        "older-same-start",
      ]);
    });
  });

  describe("findAllByCreator", () => {
    it("returns only events created by the given creator", async () => {
      await db.insert(schema.users).values([
        {
          id: UUID.H,
          email: "creator-a@example.com",
          name: "Creator A",
          passwordHash: "hash",
          role: "admin",
        },
        {
          id: UUID.I,
          email: "creator-b@example.com",
          name: "Creator B",
          passwordHash: "hash",
          role: "admin",
        },
      ]);
      await repo.createAtomic(
        makeEvent(UUID.A, FUTURE_1H, EVENT_FINISH, [], UUID.H)
      );
      await repo.createAtomic(
        makeEvent(UUID.B, FUTURE_3H, EVENT_FINISH, [], UUID.I)
      );

      const found = await repo.findAllByCreator(UUID.H);

      expect(found.map((event) => event.id)).toEqual([UUID.A]);
      expect(found[0]?.creatorUserId).toBe(UUID.H);
    });

    it("excludes legacy events with no creator", async () => {
      await db.insert(schema.users).values({
        id: UUID.H,
        email: "creator-a@example.com",
        name: "Creator A",
        passwordHash: "hash",
        role: "admin",
      });
      await repo.createAtomic(makeEvent(UUID.A));

      await expect(repo.findAllByCreator(UUID.H)).resolves.toEqual([]);
    });
  });

  describe("findBySlug", () => {
    it("returns null when event does not exist", async () => {
      expect(await repo.findBySlug("test-event")).toBeNull();
    });

    it("returns event when found by slug", async () => {
      const event = makeEvent(UUID.A);
      await repo.createAtomic(event);
      const found = await repo.findBySlug("test-event");
      expect(found).not.toBeNull();
      expect(found?.id).toBe(UUID.A);
      expect(found?.slug).toBe("test-event");
      expect(found?.participantsCount).toBe(0);
    });

    it("returns null for unknown slug", async () => {
      const event = makeEvent(UUID.A);
      await repo.createAtomic(event);
      expect(await repo.findBySlug("no-such-slug")).toBeNull();
    });
  });

  describe("createAtomic", () => {
    it("creates event when no active event exists", async () => {
      const event = makeEvent(UUID.B);
      const result = await repo.createAtomic(event);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.event.name.toString()).toBe("Test Event");
      }
    });

    it("persists and reads explicit date-time options in sorted order", async () => {
      const options = validateEventDateTimeOptions(
        [
          { date: "2099-04-27", startHour: 10 },
          { date: "2099-04-26", startHour: 15 },
          { date: "2099-04-26", startHour: 13 },
        ],
        NOW
      );
      const event = makeEvent(UUID.B, FUTURE_1H, EVENT_FINISH, options);

      const result = await repo.createAtomic(event);
      expect(result.success).toBe(true);

      const found = await repo.findById(UUID.B);
      expect(found?.dateTimeOptions).toEqual([
        {
          date: "2099-04-26",
          startHour: 13,
          slotStartAt: new Date("2099-04-26T13:00:00.000Z"),
          slotEndAt: new Date("2099-04-26T14:00:00.000Z"),
        },
        {
          date: "2099-04-26",
          startHour: 15,
          slotStartAt: new Date("2099-04-26T15:00:00.000Z"),
          slotEndAt: new Date("2099-04-26T16:00:00.000Z"),
        },
        {
          date: "2099-04-27",
          startHour: 10,
          slotStartAt: new Date("2099-04-27T10:00:00.000Z"),
          slotEndAt: new Date("2099-04-27T11:00:00.000Z"),
        },
      ]);
    });

    it("allows multiple active events at the same time", async () => {
      const first = makeEvent(UUID.C, FUTURE_1H, EVENT_FINISH);
      await repo.createAtomic(first);

      const second = makeEvent(UUID.D, FUTURE_3H, EVENT_FINISH);
      const result = await repo.createAtomic(second);

      expect(result.success).toBe(true);
      expect(await repo.findById(UUID.C)).not.toBeNull();
      expect(await repo.findById(UUID.D)).not.toBeNull();
    });

    it("concurrent calls can both succeed", async () => {
      const e1 = makeEvent(UUID.E);
      const e2 = makeEvent(UUID.F);

      const [r1, r2] = await Promise.all([
        repo.createAtomic(e1),
        repo.createAtomic(e2),
      ]);

      const successes = [r1, r2].filter((r) => r.success).length;

      expect(successes).toBe(2);
    });

    it("persists creator ownership", async () => {
      await db.insert(schema.users).values({
        id: UUID.H,
        email: "creator-a@example.com",
        name: "Creator A",
        passwordHash: "hash",
        role: "admin",
      });

      const result = await repo.createAtomic(
        makeEvent(UUID.G, FUTURE_1H, EVENT_FINISH, [], UUID.H)
      );

      expect(result.event.creatorUserId).toBe(UUID.H);
      await expect(repo.findById(UUID.G)).resolves.toEqual(
        expect.objectContaining({ creatorUserId: UUID.H })
      );
    });
  });

  describe("archiveActiveById", () => {
    it("archives an active event", async () => {
      await repo.createAtomic(makeEvent(UUID.A));

      const result = await repo.archiveActiveById(UUID.A);

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.event.archivedAt).toBeInstanceOf(Date);
      }
    });

    it("returns not_found when the event does not exist", async () => {
      await expect(repo.archiveActiveById(UUID.B)).resolves.toEqual({
        success: false,
        reason: "not_found",
      });
    });

    it("returns not_active when the event is already finished", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date)
        VALUES (${UUID.C}, 'Past Event', 'past-event', NOW() - interval '2 days', NOW() - interval '1 day')
      `);

      await expect(repo.archiveActiveById(UUID.C)).resolves.toEqual({
        success: false,
        reason: "not_active",
      });
    });

    it("returns not_active when finish timestamp passed earlier today", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date)
        VALUES (${UUID.C}, 'Today Event', 'today-event', NOW() - interval '2 hours', NOW() - interval '1 hour')
      `);

      const result = await repo.archiveActiveById(UUID.C);

      expect(result).toEqual({ success: false, reason: "not_active" });
    });

    it("returns not_active when the event is already archived", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date, archived_at)
        VALUES (${UUID.D}, 'Archived Event', 'archived-event', NOW() + interval '1 hour', NOW() + interval '2 hours', NOW())
      `);

      await expect(repo.archiveActiveById(UUID.D)).resolves.toEqual({
        success: false,
        reason: "not_active",
      });
    });
  });

  describe("deleteArchivedById", () => {
    it("deletes an archived event", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date, archived_at)
        VALUES (${UUID.E}, 'Archived Event', 'archived-event', NOW() + interval '1 hour', NOW() + interval '2 hours', NOW())
      `);

      const result = await repo.deleteArchivedById(UUID.E);

      expect(result.success).toBe(true);
      expect(await repo.findById(UUID.E)).toBeNull();
    });

    it("returns not_found when the event does not exist", async () => {
      await expect(repo.deleteArchivedById(UUID.F)).resolves.toEqual({
        success: false,
        reason: "not_found",
      });
    });

    it("returns not_archived when the event is active", async () => {
      await repo.createAtomic(makeEvent(UUID.G));

      await expect(repo.deleteArchivedById(UUID.G)).resolves.toEqual({
        success: false,
        reason: "not_archived",
      });
    });

    it("returns not_archived when the event is finished but not archived", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date)
        VALUES (${UUID.H}, 'Past Event', 'past-event', NOW() - interval '2 days', NOW() - interval '1 day')
      `);

      await expect(repo.deleteArchivedById(UUID.H)).resolves.toEqual({
        success: false,
        reason: "not_archived",
      });
    });
  });

  describe("findBestDates", () => {
    it("returns empty array when event has no participants", async () => {
      await repo.createAtomic(makeEvent(UUID.A));
      expect(await repo.findBestDates(UUID.A)).toEqual([]);
    });

    it("returns perfect_match when all participants chose the same date and hour", async () => {
      await repo.createAtomic(makeEvent(UUID.A));
      await db.execute(sql`
        INSERT INTO event_participants (id, event_id, name, slug) VALUES
          (${UUID.B}, ${UUID.A}, 'Alice', 'alice'),
          (${UUID.C}, ${UUID.A}, 'Bob', 'bob')
      `);
      await db.execute(sql`
        INSERT INTO event_participant_availabilities (participant_id, event_id, availability_date, start_hour, slot_start_at, slot_end_at) VALUES
          (${UUID.B}, ${UUID.A}, '2099-04-26', 14, '2099-04-26T14:00:00Z', '2099-04-26T15:00:00Z'),
          (${UUID.C}, ${UUID.A}, '2099-04-26', 14, '2099-04-26T14:00:00Z', '2099-04-26T15:00:00Z')
      `);

      const result = await repo.findBestDates(UUID.A);

      expect(result).toHaveLength(1);
      expect(result[0].tier).toBe("perfect_match");
      expect(result[0].date).toBe("2099-04-26");
      expect(result[0].startHour).toBe(14);
      expect(result[0].count).toBe(2);
      expect(result[0].totalParticipants).toBe(2);
      expect(result[0].participants).toEqual(["Alice", "Bob"]);
    });

    it("returns day_and_hour when most (not all) participants chose the same date and hour", async () => {
      await repo.createAtomic(makeEvent(UUID.A));
      await db.execute(sql`
        INSERT INTO event_participants (id, event_id, name, slug) VALUES
          (${UUID.B}, ${UUID.A}, 'Alice', 'alice'),
          (${UUID.C}, ${UUID.A}, 'Bob', 'bob'),
          (${UUID.D}, ${UUID.A}, 'Carol', 'carol')
      `);
      await db.execute(sql`
        INSERT INTO event_participant_availabilities (participant_id, event_id, availability_date, start_hour, slot_start_at, slot_end_at) VALUES
          (${UUID.B}, ${UUID.A}, '2099-04-26', 14, '2099-04-26T14:00:00Z', '2099-04-26T15:00:00Z'),
          (${UUID.C}, ${UUID.A}, '2099-04-26', 14, '2099-04-26T14:00:00Z', '2099-04-26T15:00:00Z'),
          (${UUID.D}, ${UUID.A}, '2099-04-26', 10, '2099-04-26T10:00:00Z', '2099-04-26T11:00:00Z')
      `);

      const result = await repo.findBestDates(UUID.A);

      const dayAndHour = result.find((r) => r.tier === "day_and_hour");
      expect(dayAndHour).toBeDefined();
      expect(dayAndHour?.startHour).toBe(14);
      expect(dayAndHour?.count).toBe(2);
      expect(dayAndHour?.totalParticipants).toBe(3);
      expect(dayAndHour?.participants).toEqual(["Alice", "Bob"]);
    });

    it("returns day_only when participants share a date but not a common hour", async () => {
      await repo.createAtomic(makeEvent(UUID.A));
      await db.execute(sql`
        INSERT INTO event_participants (id, event_id, name, slug) VALUES
          (${UUID.B}, ${UUID.A}, 'Alice', 'alice'),
          (${UUID.C}, ${UUID.A}, 'Bob', 'bob'),
          (${UUID.D}, ${UUID.A}, 'Carol', 'carol')
      `);
      await db.execute(sql`
        INSERT INTO event_participant_availabilities (participant_id, event_id, availability_date, start_hour, slot_start_at, slot_end_at) VALUES
          (${UUID.B}, ${UUID.A}, '2099-04-26', 10, '2099-04-26T10:00:00Z', '2099-04-26T11:00:00Z'),
          (${UUID.C}, ${UUID.A}, '2099-04-26', 13, '2099-04-26T13:00:00Z', '2099-04-26T14:00:00Z'),
          (${UUID.D}, ${UUID.A}, '2099-04-26', 15, '2099-04-26T15:00:00Z', '2099-04-26T16:00:00Z')
      `);

      const result = await repo.findBestDates(UUID.A);

      const dayOnly = result.find((r) => r.tier === "day_only");
      expect(dayOnly).toBeDefined();
      expect(dayOnly?.date).toBe("2099-04-26");
      expect(dayOnly?.startHour).toBeNull();
      expect(dayOnly?.count).toBe(3);
      expect(dayOnly?.participants).toEqual(["Alice", "Bob", "Carol"]);
    });

    it("excludes day_only entries for dates already in a higher tier", async () => {
      await repo.createAtomic(makeEvent(UUID.A));
      await db.execute(sql`
        INSERT INTO event_participants (id, event_id, name, slug) VALUES
          (${UUID.B}, ${UUID.A}, 'Alice', 'alice'),
          (${UUID.C}, ${UUID.A}, 'Bob', 'bob')
      `);
      await db.execute(sql`
        INSERT INTO event_participant_availabilities (participant_id, event_id, availability_date, start_hour, slot_start_at, slot_end_at) VALUES
          (${UUID.B}, ${UUID.A}, '2099-04-26', 14, '2099-04-26T14:00:00Z', '2099-04-26T15:00:00Z'),
          (${UUID.C}, ${UUID.A}, '2099-04-26', 14, '2099-04-26T14:00:00Z', '2099-04-26T15:00:00Z')
      `);

      const result = await repo.findBestDates(UUID.A);

      const dayOnly = result.find((r) => r.tier === "day_only");
      expect(dayOnly).toBeUndefined();
    });

    it("returns all ranked candidates", async () => {
      await repo.createAtomic(makeEvent(UUID.A));
      await db.execute(sql`
        INSERT INTO event_participants (id, event_id, name, slug) VALUES
          (${UUID.B}, ${UUID.A}, 'Alice', 'alice')
      `);
      await db.execute(sql`
        INSERT INTO event_participant_availabilities (participant_id, event_id, availability_date, start_hour, slot_start_at, slot_end_at) VALUES
          (${UUID.B}, ${UUID.A}, '2099-04-26', 13, '2099-04-26T13:00:00Z', '2099-04-26T14:00:00Z'),
          (${UUID.B}, ${UUID.A}, '2099-04-27', 13, '2099-04-27T13:00:00Z', '2099-04-27T14:00:00Z'),
          (${UUID.B}, ${UUID.A}, '2099-04-28', 13, '2099-04-28T13:00:00Z', '2099-04-28T14:00:00Z'),
          (${UUID.B}, ${UUID.A}, '2099-04-29', 13, '2099-04-29T13:00:00Z', '2099-04-29T14:00:00Z')
      `);

      const result = await repo.findBestDates(UUID.A);

      expect(result).toHaveLength(4);
      expect(result.map((candidate) => candidate.date)).toEqual([
        "2099-04-26",
        "2099-04-27",
        "2099-04-28",
        "2099-04-29",
      ]);
    });
  });

  describe("acceptInviteAtomic", () => {
    const availabilities = [
      {
        date: "2099-04-26",
        startHour: 13,
        slotStartAt: FUTURE_1H,
        slotEndAt: FUTURE_2H,
      },
    ];

    it("creates a participant invite for the event", async () => {
      await repo.createAtomic(makeEvent(UUID.A));

      const result = await repo.acceptInviteAtomic(
        UUID.A,
        EventParticipantName.create("Arthur Silva"),
        availabilities
      );

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.participant.name).toBe("Arthur Silva");
        expect(result.participant.slug).toBe("arthur-silva");
        expect(result.participant.availabilities).toHaveLength(1);
      }
    });

    it("rejects duplicate participant names within the same event", async () => {
      await repo.createAtomic(makeEvent(UUID.A));
      await repo.acceptInviteAtomic(
        UUID.A,
        EventParticipantName.create("Arthur Silva"),
        availabilities
      );

      await expect(
        repo.acceptInviteAtomic(
          UUID.A,
          EventParticipantName.create("Arthur Silva"),
          availabilities
        )
      ).resolves.toEqual({
        success: false,
        reason: "duplicate_participant_name",
      });
    });

    it("replaces only the connected user's own availability within the same event", async () => {
      await repo.createAtomic(makeEvent(UUID.A));
      await db.execute(sql`
        INSERT INTO users (id, name, email, password_hash, role) VALUES
          (${UUID.B}, 'Common User', 'common@example.com', 'hash', 'guest'),
          (${UUID.C}, 'Other User', 'other@example.com', 'hash', 'guest')
      `);

      const first = await repo.acceptInviteAtomic(
        UUID.A,
        EventParticipantName.create("Arthur Silva"),
        availabilities,
        UUID.B
      );
      const other = await repo.acceptInviteAtomic(
        UUID.A,
        EventParticipantName.create("Bruna Silva"),
        [
          {
            date: "2099-04-26",
            startHour: 15,
            slotStartAt: FUTURE_3H,
            slotEndAt: new Date("2099-04-26T16:00:00.000Z"),
          },
        ],
        UUID.C
      );

      const replacementAvailability = {
        date: "2099-04-27",
        startHour: 13,
        slotStartAt: new Date("2099-04-27T13:00:00.000Z"),
        slotEndAt: new Date("2099-04-27T14:00:00.000Z"),
      };
      const replacement = await repo.acceptInviteAtomic(
        UUID.A,
        EventParticipantName.create("Arthur Changed"),
        [replacementAvailability],
        UUID.B
      );

      expect(first.success).toBe(true);
      expect(other.success).toBe(true);
      expect(replacement.success).toBe(true);
      if (first.success && other.success && replacement.success) {
        expect(replacement.participant.id).toBe(first.participant.id);
        expect(replacement.participant.name).toBe("Arthur Silva");
        expect(replacement.participant.slug).toBe("arthur-silva");
        expect(replacement.participant.availabilities).toEqual([
          replacementAvailability,
        ]);

        const rows = await db.execute(sql`
          SELECT p.user_id, p.name, a.availability_date, a.start_hour
          FROM event_participants p
          JOIN event_participant_availabilities a ON a.participant_id = p.id
          WHERE p.event_id = ${UUID.A}
          ORDER BY p.name
        `);

        expect(rows).toEqual([
          {
            user_id: UUID.B,
            name: "Arthur Silva",
            availability_date: "2099-04-27",
            start_hour: 13,
          },
          {
            user_id: UUID.C,
            name: "Bruna Silva",
            availability_date: "2099-04-26",
            start_hour: 15,
          },
        ]);
      }
    });

    it("allows the same participant name in a different event", async () => {
      await db.execute(sql`
        INSERT INTO events (id, name, slug, start_date, finish_date)
        VALUES
          (${UUID.A}, 'Past Event', 'past-event', NOW() - interval '2 days', NOW() - interval '1 day'),
          (${UUID.H}, 'Archived Event', 'archived-event', NOW() + interval '1 hour', NOW() + interval '2 hours')
      `);

      const first = await repo.acceptInviteAtomic(
        UUID.A,
        EventParticipantName.create("Arthur Silva"),
        availabilities
      );
      const second = await repo.acceptInviteAtomic(
        UUID.H,
        EventParticipantName.create("Arthur Silva"),
        availabilities
      );

      expect(first.success).toBe(true);
      expect(second.success).toBe(true);
    });
  });
});
