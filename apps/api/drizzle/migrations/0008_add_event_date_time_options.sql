CREATE TABLE "event_date_time_options" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "event_id" uuid NOT NULL,
  "option_date" date NOT NULL,
  "start_hour" integer NOT NULL,
  "slot_start_at" timestamp with time zone NOT NULL,
  "slot_end_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "event_date_time_options_event_id_date_hour_unique" UNIQUE("event_id","option_date","start_hour")
);
--> statement-breakpoint
ALTER TABLE "event_date_time_options"
ADD CONSTRAINT "event_date_time_options_event_id_events_id_fk"
FOREIGN KEY ("event_id") REFERENCES "public"."events"("id")
ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
INSERT INTO "event_date_time_options" (
  "event_id",
  "option_date",
  "start_hour",
  "slot_start_at",
  "slot_end_at"
)
SELECT
  e."id",
  slot."slot_start_at"::date,
  EXTRACT(HOUR FROM slot."slot_start_at")::integer,
  slot."slot_start_at",
  slot."slot_start_at" + INTERVAL '1 hour'
FROM "events" e
CROSS JOIN LATERAL generate_series(
  date_trunc('hour', e."start_date"),
  date_trunc('hour', e."finish_date" - INTERVAL '1 hour'),
  INTERVAL '1 hour'
) AS slot("slot_start_at")
WHERE slot."slot_start_at" >= e."start_date"
  AND slot."slot_start_at" + INTERVAL '1 hour' <= e."finish_date";
