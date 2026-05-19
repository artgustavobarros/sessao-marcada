import { z } from "zod";

export const PromoteToAdminSchema = z.object({
  role: z.literal("admin"),
});

export type PromoteToAdminDto = z.infer<typeof PromoteToAdminSchema>;
