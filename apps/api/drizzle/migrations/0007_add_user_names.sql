ALTER TABLE "users" ADD COLUMN "name" varchar(120);
--> statement-breakpoint
UPDATE "users"
SET "name" = COALESCE(NULLIF(split_part("email", '@', 1), ''), 'User')
WHERE "name" IS NULL;
--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "name" SET NOT NULL;
