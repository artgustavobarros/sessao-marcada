import { loadEnv } from "../src/load-env";

loadEnv(process.env.APP_ENV === "test" ? "test" : "dev");

import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

async function reset() {
  const client = postgres(process.env.DATABASE_URL ?? "");
  const db = drizzle(client);
  await db.execute(sql`TRUNCATE TABLE events RESTART IDENTITY CASCADE`);
  console.log("DB reset: events table truncated");
  await client.end();
}

reset().catch((e) => {
  console.error(e);
  process.exit(1);
});
