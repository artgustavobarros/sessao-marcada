import { createEnv } from "@t3-oss/env-core";
import { z } from "zod";

export const env = createEnv({
  emptyStringAsUndefined: true,
  clientPrefix: "VITE_",
  client: {
    VITE_API_URL: z.url(),
    VITE_WEB_URL: z.url(),
  },
  runtimeEnv: import.meta.env,
});
