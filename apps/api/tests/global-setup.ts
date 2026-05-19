import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import type { TestProject } from "vitest/node";
import { loadEnv } from "../src/load-env";

declare module "vitest" {
  export interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

loadEnv("dev");
process.env.USER_ACCESS_TOKEN_SECRET ??=
  "test-user-access-token-secret-32-chars";
process.env.USER_REFRESH_TOKEN_SECRET ??=
  "test-user-refresh-token-secret-32-chars";

let currentSchema = "";

export default async function setup(project: TestProject): Promise<void> {
  const baseUrl = (process.env.DATABASE_URL ?? "").split("?")[0];
  const schema = `test_${randomUUID().replace(/-/g, "")}`;
  currentSchema = schema;
  const schemaUrl = `${baseUrl}?options=-csearch_path%3D${schema}`;

  const sql = postgres(baseUrl);

  const leftovers = await sql<{ schema_name: string }[]>`
    SELECT schema_name FROM information_schema.schemata
    WHERE schema_name LIKE 'test_%'
  `;
  for (const row of leftovers) {
    await sql`DROP SCHEMA IF EXISTS ${sql(row.schema_name)} CASCADE`;
  }

  await sql`CREATE SCHEMA ${sql(schema)}`;
  await sql.end();

  const result = spawnSync("yarn", ["db:migrate"], {
    env: {
      ...process.env,
      APP_ENV: "dev",
      DATABASE_URL: schemaUrl,
      DRIZZLE_MIGRATIONS_SCHEMA: schema,
    },
    stdio: "inherit",
    cwd: process.cwd(),
  });

  if (result.status !== 0) {
    throw new Error("db:migrate failed during test schema setup");
  }

  project.provide("testDatabaseUrl", schemaUrl);
}

export async function teardown(): Promise<void> {
  loadEnv("dev");
  const baseUrl = (process.env.DATABASE_URL ?? "").split("?")[0];
  const sql = postgres(baseUrl);
  await sql`DROP SCHEMA IF EXISTS ${sql(currentSchema)} CASCADE`;
  await sql.end();
}
