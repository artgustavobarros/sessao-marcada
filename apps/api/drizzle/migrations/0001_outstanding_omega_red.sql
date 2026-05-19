ALTER TABLE "events" ADD COLUMN "slug" varchar(80);
UPDATE "events" SET "slug" = lower(regexp_replace(trim(name), '[^a-zA-Z0-9]+', '-', 'g'));
ALTER TABLE "events" ALTER COLUMN "slug" SET NOT NULL;
CREATE INDEX IF NOT EXISTS "events_slug_idx" ON "events" ("slug");
