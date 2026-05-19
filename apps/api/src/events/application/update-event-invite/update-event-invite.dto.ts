import { z } from "zod";

const UpdateInviteAvailabilitySchema = z.object({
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

export const UpdateEventInviteSchema = z.object({
  participantId: z.string().uuid("Participant ID must be a valid UUID"),
  availabilities: z
    .array(UpdateInviteAvailabilitySchema)
    .min(1, "At least one availability must be selected"),
});

export type UpdateEventInviteDto = z.infer<typeof UpdateEventInviteSchema>;
