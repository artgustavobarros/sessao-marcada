import { z } from "zod";

export const ChangePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(6, "Password must contain at least 6 characters"),
    newPassword: z
      .string()
      .min(6, "Password must contain at least 6 characters"),
    confirmPassword: z
      .string()
      .min(6, "Password must contain at least 6 characters"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type ChangePasswordDto = z.infer<typeof ChangePasswordSchema>;
