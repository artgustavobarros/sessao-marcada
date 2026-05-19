import { sql } from "drizzle-orm";
import {
  date,
  integer,
  pgTable,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 120 }).notNull(),
    email: varchar("email", { length: 320 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    role: varchar("role", { length: 20 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    emailUnique: unique("users_email_unique").on(table.email),
  })
);

export const refreshTokens = pgTable(
  "refresh_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenId: uuid("token_id").notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    tokenIdUnique: unique("refresh_tokens_token_id_unique").on(table.tokenId),
    tokenHashUnique: unique("refresh_tokens_token_hash_unique").on(
      table.tokenHash
    ),
  })
);

export const events = pgTable("events", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 60 }).notNull(),
  slug: varchar("slug", { length: 80 }).notNull(),
  creatorUserId: uuid("creator_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  startDate: timestamp("start_date", { withTimezone: true }).notNull(),
  finishDate: timestamp("finish_date", { withTimezone: true }).notNull(),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const eventDateTimeOptions = pgTable(
  "event_date_time_options",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    optionDate: date("option_date", { mode: "string" }).notNull(),
    startHour: integer("start_hour").notNull(),
    slotStartAt: timestamp("slot_start_at", { withTimezone: true }).notNull(),
    slotEndAt: timestamp("slot_end_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    eventDateHourUnique: unique(
      "event_date_time_options_event_id_date_hour_unique"
    ).on(table.eventId, table.optionDate, table.startHour),
  })
);

export const eventParticipants = pgTable(
  "event_participants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    name: varchar("name", { length: 120 }).notNull(),
    slug: varchar("slug", { length: 60 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    eventSlugUnique: unique("event_participants_event_id_slug_unique").on(
      table.eventId,
      table.slug
    ),
    eventUserUnique: uniqueIndex("event_participants_event_id_user_id_unique")
      .on(table.eventId, table.userId)
      .where(sql`${table.userId} IS NOT NULL`),
  })
);

export const eventParticipantAvailabilities = pgTable(
  "event_participant_availabilities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    participantId: uuid("participant_id")
      .notNull()
      .references(() => eventParticipants.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    availabilityDate: date("availability_date", { mode: "string" }).notNull(),
    startHour: integer("start_hour").notNull(),
    slotStartAt: timestamp("slot_start_at", { withTimezone: true }).notNull(),
    slotEndAt: timestamp("slot_end_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    participantDateUnique: unique(
      "event_participant_availabilities_participant_id_date_unique"
    ).on(table.participantId, table.availabilityDate),
  })
);

export type EventRow = typeof events.$inferSelect;
export type NewEventRow = typeof events.$inferInsert;
export type EventDateTimeOptionRow = typeof eventDateTimeOptions.$inferSelect;
export type EventParticipantRow = typeof eventParticipants.$inferSelect;
export type EventParticipantAvailabilityRow =
  typeof eventParticipantAvailabilities.$inferSelect;
export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
export type RefreshTokenRow = typeof refreshTokens.$inferSelect;
export type NewRefreshTokenRow = typeof refreshTokens.$inferInsert;
