import { z } from "zod";

export const UpdateCurrentUserSchema = z
  .object({
    email: z.email("Email is invalid").optional(),
    name: z
      .string()
      .trim()
      .min(1, "Name must contain between 1 and 120 characters")
      .max(120, "Name must contain between 1 and 120 characters")
      .optional(),
    password: z
      .string()
      .min(6, "Password must contain at least 6 characters")
      .optional(),
  })
  .refine((value) => value.email || value.name || value.password, {
    message: "At least one profile field must be provided",
  });

export type UpdateCurrentUserDto = z.infer<typeof UpdateCurrentUserSchema>;
