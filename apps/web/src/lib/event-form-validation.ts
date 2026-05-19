import { z } from "zod";
import { buildInvitePayload } from "@/lib/event-invite-utils";

const API_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const HOUR_PATTERN = /^(0\d|1\d|2[0-3])$/;

const requiredText = (message: string) =>
  z.string().refine((value) => value.trim().length > 0, message);

const dateValue = (message: string) =>
  z.string().regex(API_DATE_PATTERN, message);

const hourValue = (message: string) => z.string().regex(HOUR_PATTERN, message);

export const createEventFormSchema = z
  .object({
    name: requiredText("Informe o nome do evento."),
    selectedHoursByDate: z.record(
      dateValue("Selecione uma data válida."),
      z.array(hourValue("Selecione um horário válido.")).min(1, {
        message: "Selecione ao menos um horário por data.",
      })
    ),
  })
  .refine((value) => Object.keys(value.selectedHoursByDate).length > 0, {
    message: "Selecione ao menos uma data.",
    path: ["selectedHoursByDate"],
  });

export const inviteAvailabilityFormSchema = z.object({
  name: requiredText("Informe seu nome."),
  selectedHoursByDate: z
    .record(z.string(), z.string())
    .refine((value) => Object.keys(value).length > 0, {
      message: "Selecione ao menos um dia.",
    }),
});

export type CreateEventFormValues = z.infer<typeof createEventFormSchema>;
export type InviteAvailabilityFormValues = z.infer<
  typeof inviteAvailabilityFormSchema
>;

export function buildSchemaValidatedInvitePayload(
  values: InviteAvailabilityFormValues
) {
  return buildInvitePayload(values.name.trim(), values.selectedHoursByDate);
}
