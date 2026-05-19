ALTER TABLE "events" ADD COLUMN "creator_user_id" uuid;
--> statement-breakpoint
ALTER TABLE "events"
ADD CONSTRAINT "events_creator_user_id_users_id_fk"
FOREIGN KEY ("creator_user_id") REFERENCES "public"."users"("id")
ON DELETE set null ON UPDATE no action;
