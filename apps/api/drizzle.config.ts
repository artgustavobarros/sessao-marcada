import { loadEnv } from "./src/load-env";

loadEnv(process.env.APP_ENV === "test" ? "test" : "dev");

import type { Config } from "drizzle-kit";

export default {
  schema: "./src/events/infrastructure/drizzle/event.schema.ts",
  out: "./drizzle/migrations",
  dialect: "postgresql",
  migrations: {
    schema: process.env.DRIZZLE_MIGRATIONS_SCHEMA ?? "drizzle",
  },
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
} satisfies Config;
