UPDATE "users" SET "role" = 'guest' WHERE "role" = 'common';
--> statement-breakpoint
INSERT INTO "users" ("name", "email", "password_hash", "role")
VALUES (
  'Super Admin',
  'super@super.com',
  'scrypt:super_admin_seed_salt_2026:e4528e63a1b41691f124811387204efc14d9d2644ebc94fd96d099e10061b8ddafbb9516882edc407cfd00964699f62cff6c09ada8025c12ee3b3f8c525c43af',
  'super_admin'
)
ON CONFLICT ("email") DO NOTHING;
