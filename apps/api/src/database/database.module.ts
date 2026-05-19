import { Global, Module } from "@nestjs/common";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";
import { env } from "../env";
import * as schema from "../events/infrastructure/drizzle/event.schema";

export const DRIZZLE = Symbol("DRIZZLE");
export const POSTGRES_CLIENT = Symbol("POSTGRES_CLIENT");
const POSTGRES_CLIENT_SHUTDOWN = Symbol("POSTGRES_CLIENT_SHUTDOWN");

export type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;
export type PostgresClient = Sql;

@Global()
@Module({
  providers: [
    {
      provide: POSTGRES_CLIENT,
      useFactory: (): PostgresClient => postgres(env.DATABASE_URL),
    },
    {
      provide: DRIZZLE,
      inject: [POSTGRES_CLIENT],
      useFactory: (client: PostgresClient): DrizzleDb =>
        drizzle(client, { schema }),
    },
    {
      provide: POSTGRES_CLIENT_SHUTDOWN,
      inject: [POSTGRES_CLIENT],
      useFactory: (client: PostgresClient) => ({
        async onApplicationShutdown() {
          await client.end();
        },
      }),
    },
  ],
  exports: [DRIZZLE],
})
export class DatabaseModule {}
