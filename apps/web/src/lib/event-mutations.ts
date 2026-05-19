import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { EventResult } from "@/lib/api";
import { api } from "@/lib/api";
import {
  archiveEventCache,
  deleteEventCache,
  type EventCacheSnapshot,
  eventQueryKeys,
  invalidateEventQueries,
  rollbackEventCache,
  setEventCache,
} from "@/lib/event-query-cache";
import type { EventDateTimeOptionInput } from "@/lib/event-timezone";

export interface CreateEventInput {
  date_time_options: EventDateTimeOptionInput[];
  name: string;
}

export interface AcceptInviteInput {
  availabilities: { date: string; startHour: number }[];
  event: EventResult;
  name: string;
}

export interface UpdateInviteInput {
  availabilities: { date: string; startHour: number }[];
  event: EventResult;
  participantId: string;
}

export interface EventInput {
  event: EventResult;
}

interface EventMutationContext {
  event: EventResult;
  snapshot: EventCacheSnapshot;
}

async function cancelEventQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  event: Pick<EventResult, "id" | "slug">
) {
  await Promise.all([
    queryClient.cancelQueries({ queryKey: eventQueryKeys.list() }),
    queryClient.cancelQueries({
      queryKey: eventQueryKeys.detailBySlug(event.slug),
    }),
    queryClient.cancelQueries({
      queryKey: eventQueryKeys.detailById(event.id),
    }),
    queryClient.cancelQueries({
      queryKey: eventQueryKeys.bestDates(event.slug),
    }),
  ]);
}

export function useCreateEventMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateEventInput) => api.createEvent(input),
    onSuccess: async (event) => {
      setEventCache(queryClient, event);
      await invalidateEventQueries(queryClient, event);
    },
  });
}

export function useAcceptInviteMutation() {
  const queryClient = useQueryClient();

  return useMutation<
    { id: string },
    Error,
    AcceptInviteInput,
    EventMutationContext
  >({
    mutationFn: ({ event, name, availabilities }) =>
      api.acceptInvite(event.slug, { name, availabilities }),
    onMutate: async ({ event }) => {
      await cancelEventQueries(queryClient, event);

      return {
        event,
        snapshot: {
          bestDates: queryClient.getQueryData(
            eventQueryKeys.bestDates(event.slug)
          ),
          detailById: queryClient.getQueryData(
            eventQueryKeys.detailById(event.id)
          ),
          detailBySlug: queryClient.getQueryData(
            eventQueryKeys.detailBySlug(event.slug)
          ),
          list: queryClient.getQueryData(eventQueryKeys.list()),
        },
      };
    },
    onError: (_error, _variables, context) => {
      if (context) {
        rollbackEventCache(queryClient, context.event, context.snapshot);
      }
    },
    onSettled: async (_data, _error, variables) => {
      await invalidateEventQueries(queryClient, variables.event);
    },
  });
}

export function useUpdateInviteMutation() {
  const queryClient = useQueryClient();

  return useMutation<unknown, Error, UpdateInviteInput>({
    mutationFn: ({ event, participantId, availabilities }) =>
      api.updateInvite(event.slug, { participantId, availabilities }),
    onSettled: async (_data, _error, variables) => {
      await invalidateEventQueries(queryClient, variables.event);
    },
  });
}

export function useArchiveEventMutation() {
  const queryClient = useQueryClient();

  return useMutation<unknown, Error, EventInput, EventMutationContext>({
    mutationFn: ({ event }) => api.archiveEvent(event.id),
    onMutate: async ({ event }) => {
      await cancelEventQueries(queryClient, event);

      return {
        event,
        snapshot: archiveEventCache(queryClient, event),
      };
    },
    onError: (_error, _variables, context) => {
      if (context) {
        rollbackEventCache(queryClient, context.event, context.snapshot);
      }
    },
    onSettled: async (_data, _error, variables) => {
      await invalidateEventQueries(queryClient, variables.event);
    },
  });
}

export function useDeleteEventMutation() {
  const queryClient = useQueryClient();

  return useMutation<unknown, Error, EventInput, EventMutationContext>({
    mutationFn: ({ event }) => api.deleteEvent(event.id),
    onMutate: async ({ event }) => {
      await cancelEventQueries(queryClient, event);

      return {
        event,
        snapshot: deleteEventCache(queryClient, event),
      };
    },
    onError: (_error, _variables, context) => {
      if (context) {
        rollbackEventCache(queryClient, context.event, context.snapshot);
      }
    },
    onSettled: async (_data, _error, variables) => {
      await invalidateEventQueries(queryClient, variables.event);
    },
  });
}
