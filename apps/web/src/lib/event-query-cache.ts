import type { QueryClient } from "@tanstack/react-query";
import type { BestDateResult, EventResult } from "@/lib/api";

export const eventQueryKeys = {
  all: ["events"] as const,
  lists: () => [...eventQueryKeys.all, "list"] as const,
  list: () => [...eventQueryKeys.lists()] as const,
  details: () => [...eventQueryKeys.all, "detail"] as const,
  detailBySlug: (slug: string) =>
    [...eventQueryKeys.details(), "slug", slug] as const,
  detailById: (id: string) => [...eventQueryKeys.details(), "id", id] as const,
  bestDates: (slug: string) =>
    [...eventQueryKeys.all, "best-dates", slug] as const,
};

export interface EventCacheSnapshot {
  bestDates?: BestDateResult[];
  detailById?: EventResult;
  detailBySlug?: EventResult;
  list?: EventResult[];
}

export function upsertEventList(
  events: EventResult[] | undefined,
  event: EventResult
): EventResult[] {
  if (!events) {
    return [event];
  }

  const index = events.findIndex((item) => item.id === event.id);
  if (index === -1) {
    return [event, ...events];
  }

  return events.map((item) => (item.id === event.id ? event : item));
}

export function updateEventInList(
  events: EventResult[] | undefined,
  event: EventResult
): EventResult[] | undefined {
  if (!events) {
    return events;
  }

  return events.map((item) => (item.id === event.id ? event : item));
}

export function removeEventFromList(
  events: EventResult[] | undefined,
  eventId: string
): EventResult[] | undefined {
  return events?.filter((item) => item.id !== eventId);
}

export function archiveEventValue(event: EventResult): EventResult {
  return {
    ...event,
    status: "archived",
  };
}

export function snapshotEventCache(
  queryClient: QueryClient,
  event: EventResult
): EventCacheSnapshot {
  return {
    bestDates: queryClient.getQueryData(eventQueryKeys.bestDates(event.slug)),
    detailById: queryClient.getQueryData(eventQueryKeys.detailById(event.id)),
    detailBySlug: queryClient.getQueryData(
      eventQueryKeys.detailBySlug(event.slug)
    ),
    list: queryClient.getQueryData(eventQueryKeys.list()),
  };
}

export function rollbackEventCache(
  queryClient: QueryClient,
  event: EventResult,
  snapshot: EventCacheSnapshot
) {
  queryClient.setQueryData(eventQueryKeys.list(), snapshot.list);
  queryClient.setQueryData(
    eventQueryKeys.detailBySlug(event.slug),
    snapshot.detailBySlug
  );
  queryClient.setQueryData(
    eventQueryKeys.detailById(event.id),
    snapshot.detailById
  );
  queryClient.setQueryData(
    eventQueryKeys.bestDates(event.slug),
    snapshot.bestDates
  );
}

export function setEventCache(queryClient: QueryClient, event: EventResult) {
  queryClient.setQueryData<EventResult[]>(eventQueryKeys.list(), (events) =>
    upsertEventList(events, event)
  );
  queryClient.setQueryData(eventQueryKeys.detailBySlug(event.slug), event);
  queryClient.setQueryData(eventQueryKeys.detailById(event.id), event);
}

export function archiveEventCache(
  queryClient: QueryClient,
  event: EventResult
): EventCacheSnapshot {
  const snapshot = snapshotEventCache(queryClient, event);
  const archivedEvent = archiveEventValue(event);

  queryClient.setQueryData<EventResult[]>(eventQueryKeys.list(), (events) =>
    updateEventInList(events, archivedEvent)
  );
  queryClient.setQueryData(
    eventQueryKeys.detailBySlug(event.slug),
    archivedEvent
  );
  queryClient.setQueryData(eventQueryKeys.detailById(event.id), archivedEvent);

  return snapshot;
}

export function deleteEventCache(
  queryClient: QueryClient,
  event: EventResult
): EventCacheSnapshot {
  const snapshot = snapshotEventCache(queryClient, event);

  queryClient.setQueryData<EventResult[]>(eventQueryKeys.list(), (events) =>
    removeEventFromList(events, event.id)
  );
  queryClient.setQueryData(eventQueryKeys.detailBySlug(event.slug), undefined);
  queryClient.setQueryData(eventQueryKeys.detailById(event.id), undefined);
  queryClient.setQueryData(eventQueryKeys.bestDates(event.slug), undefined);

  return snapshot;
}

export async function invalidateEventQueries(
  queryClient: QueryClient,
  event: Pick<EventResult, "id" | "slug">
) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: eventQueryKeys.list() }),
    queryClient.invalidateQueries({
      queryKey: eventQueryKeys.detailBySlug(event.slug),
    }),
    queryClient.invalidateQueries({
      queryKey: eventQueryKeys.detailById(event.id),
    }),
    queryClient.invalidateQueries({
      queryKey: eventQueryKeys.bestDates(event.slug),
    }),
  ]);
}
