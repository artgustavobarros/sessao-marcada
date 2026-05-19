export function isEventActiveAtInstant(
  archivedAt: Date | null,
  finishDate: Date,
  now: Date = new Date()
): boolean {
  return archivedAt === null && finishDate.getTime() > now.getTime();
}
