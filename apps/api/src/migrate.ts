import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error("DATABASE_URL is not set");
}

const client = postgres(url, { max: 1 });
const db = drizzle(client);

migrate(db, { migrationsFolder: "drizzle/migrations" })
  .then(() => client.end())
  .catch((err) => {
    console.error("Migration failed", err);
    process.exit(1);
  });
