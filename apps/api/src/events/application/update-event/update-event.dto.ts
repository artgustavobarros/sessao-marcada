import { z } from "zod";

const UpdateEventDateTimeOptionSchema = z
  .object({
    date: z
      .string()
      .min(1, "Event option date is required")
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Event option date is invalid")
      .optional(),
    slot_start_at: z
      .string()
      .datetime({ offset: true, message: "Event option slot start is invalid" })
      .optional(),
    startHour: z
      .number()
      .int("Event option hour is invalid")
      .min(0, "Event option hour is invalid")
      .max(23, "Event option hour is invalid")
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.slot_start_at) {
      return;
    }

    if (!value.date) {
      ctx.addIssue({
        code: "custom",
        message: "Event option date is required",
        path: ["date"],
      });
    }

    if (value.startHour == null) {
      ctx.addIssue({
        code: "custom",
        message: "Event option hour is required",
        path: ["startHour"],
      });
    }
  });

export const UpdateEventSchema = z
  .object({
    name: z.string().min(1, "Event name is required"),
    date_time_options: z.array(UpdateEventDateTimeOptionSchema),
  })
  .superRefine((value, ctx) => {
    if (value.date_time_options.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "At least one event date-time option is required",
        path: ["date_time_options"],
      });
    }

    const seen = new Set<string>();
    for (const option of value.date_time_options) {
      const key = option.slot_start_at ?? `${option.date}:${option.startHour}`;
      if (seen.has(key)) {
        ctx.addIssue({
          code: "custom",
          message: "Event date-time options must be unique",
          path: ["date_time_options"],
        });
        break;
      }
      seen.add(key);
    }
  });

export type UpdateEventDto = z.infer<typeof UpdateEventSchema>;
