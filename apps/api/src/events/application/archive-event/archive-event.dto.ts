import { z } from "zod";

export const ArchiveEventSchema = z.object({});

export type ArchiveEventDto = z.infer<typeof ArchiveEventSchema>;
