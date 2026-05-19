import { createEnv, type StandardSchemaV1 } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  emptyStringAsUndefined: true,
  onValidationError: (issues: readonly StandardSchemaV1.Issue[]) => {
    const variables = issues
      .map((issue) => issue.path?.join("."))
      .filter((value): value is string => Boolean(value))
      .join(", ");
    throw new Error(
      variables
        ? `Invalid environment variables: ${variables}`
        : "Invalid environment variables"
    );
  },
  server: {
    DATABASE_URL: z.url(),
    ARCHIVE_EVENT_PASSWORD: z.string().min(1),
    FRONTEND_URL: z.url(),
    PORT: z.coerce.number().default(3001),
    USER_ACCESS_TOKEN_SECRET: z.string().min(32),
    USER_ACCESS_TOKEN_TTL_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .default(3600),
    USER_REFRESH_TOKEN_SECRET: z.string().min(32),
    USER_REFRESH_TOKEN_TTL_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .default(60 * 60 * 24 * 30),
  },
  runtimeEnv: process.env,
});
