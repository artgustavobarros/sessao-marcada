import { z } from "zod";

export const DeleteEventSchema = z.object({});

export type DeleteEventDto = z.infer<typeof DeleteEventSchema>;
