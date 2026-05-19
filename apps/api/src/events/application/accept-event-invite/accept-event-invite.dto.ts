import { z } from "zod";

const InviteAvailabilitySchema = z.object({
  date: z
    .string()
    .min(1, "Availability date is required")
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Availability date is invalid"),
  startHour: z
    .number()
    .int("Availability hour is invalid")
    .min(0, "Availability hour is invalid")
    .max(23, "Availability hour is invalid"),
});

export const AcceptEventInviteSchema = z.object({
  name: z.string().min(1, "Participant name is required"),
  availabilities: z
    .array(InviteAvailabilitySchema)
    .min(1, "At least one availability must be selected"),
});

export type AcceptEventInviteDto = z.infer<typeof AcceptEventInviteSchema>;
