import { inject } from "vitest";

declare module "vitest" {
  export interface ProvidedContext {
    testDatabaseUrl: string;
  }
}

const testDatabaseUrl = inject("testDatabaseUrl");
if (testDatabaseUrl) {
  process.env.DATABASE_URL = testDatabaseUrl;
}

process.env.ARCHIVE_EVENT_PASSWORD ??= "test-archive-password";
process.env.FRONTEND_URL ??= "http://localhost:3000";
process.env.USER_ACCESS_TOKEN_SECRET ??=
  "test-user-access-token-secret-32-chars";
process.env.USER_REFRESH_TOKEN_SECRET ??=
  "test-user-refresh-token-secret-32-chars";
