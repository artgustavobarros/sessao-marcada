import { z } from "zod";

export const RefreshSessionSchema = z.object({
  refresh_token: z.string().min(1, "Refresh token is required").optional(),
});

export type RefreshSessionDto = z.infer<typeof RefreshSessionSchema>;
