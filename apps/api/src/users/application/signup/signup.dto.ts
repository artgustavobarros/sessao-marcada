import { z } from "zod";

const BaseUserSchema = z.object({
  email: z.email("Email is invalid"),
  name: z
    .string()
    .trim()
    .min(1, "Name must contain between 1 and 120 characters")
    .max(120, "Name must contain between 1 and 120 characters")
    .optional(),
  password: z.string().min(6, "Password must contain at least 6 characters"),
});

export const SignUpSchema = BaseUserSchema.extend({
  confirmationPassword: z
    .string()
    .min(6, "Password must contain at least 6 characters"),
}).refine((data) => data.password === data.confirmationPassword, {
  message: "Passwords do not match",
  path: ["confirmationPassword"],
});

export type SignUpDto = z.infer<typeof SignUpSchema>;
