import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArchiveTab } from "@/components/event/archive-tab";
import { AvailabilityTab } from "@/components/event/availability-tab";
import { InviteTab } from "@/components/event/invite-tab";
import { ResultsTab } from "@/components/event/results-tab";
import type { SubmissionRecord } from "@/components/event/types";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { env } from "@/env";
import type { BestDateResult, EventResult } from "@/lib/api";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { formatEventOptionsSummary } from "@/lib/date-utils";
import { eventQueryKeys } from "@/lib/event-query-cache";
import { applyRouteMetadata, routeMetadata } from "@/lib/metadata";

export const Route = createFileRoute("/events/$slug")({
  component: EventDetailPage,
});

function EventHeader({
  event,
  bestDates,
}: {
  event: EventResult;
  bestDates: BestDateResult[];
}) {
  const router = useRouter();
  const participantCount =
    bestDates.length > 0 ? bestDates[0].totalParticipants : 0;

  return (
    <div className="px-5 pt-6">
      <Button
        className="mb-4 h-auto cursor-pointer items-center gap-1 border-none bg-transparent px-0 py-0 font-head font-semibold text-[#888] text-[17px] hover:bg-transparent hover:text-[#888]"
        onClick={() => router.navigate({ to: "/events" })}
        type="button"
        variant="ghost"
      >
        ← Eventos
      </Button>
      <div className="mb-1.5 flex items-start justify-between gap-3">
        <h1 className="m-0 font-extrabold font-head text-[28px] tracking-[-0.03em]">
          {event.name}
        </h1>
        <StatusBadge status={event.status} />
      </div>
      <p className="mb-5 font-body text-[#777] text-[17px]">
        {formatEventOptionsSummary(event)}
        {participantCount > 0 && (
          <span>
            {" "}
            · {participantCount}{" "}
            {participantCount === 1 ? "participante" : "participantes"}
          </span>
        )}
      </p>
    </div>
  );
}

function EventDetailPage() {
  const { slug } = Route.useParams();
  const router = useRouter();
  const { user } = useAuth();
  const canManageEvents =
    user?.role === "admin" || user?.role === "super_admin";

  const eventQuery = useQuery({
    queryKey: eventQueryKeys.detailBySlug(slug),
    queryFn: () => api.getEventBySlug(slug),
    retry: false,
  });
  const bestDatesQuery = useQuery({
    queryKey: eventQueryKeys.bestDates(slug),
    queryFn: () => api.getBestDates(slug).catch(() => [] as BestDateResult[]),
  });

  const event = eventQuery.data ?? null;
  const bestDates = bestDatesQuery.data ?? [];
  const loading = eventQuery.isPending || bestDatesQuery.isPending;
  const notFound = eventQuery.isError;
  const [submissionRecord, setSubmissionRecord] =
    useState<SubmissionRecord | null>(null);

  useEffect(() => {
    applyRouteMetadata(env.VITE_WEB_URL, {
      ...routeMetadata.eventDetail(event?.name),
      path: `/events/${slug}`,
    });
  }, [event?.name, slug]);

  if (loading) {
    return (
      <div className="page-shell page-shell-gutters py-[60px] text-center">
        <p className="font-body text-[#888]">Carregando...</p>
      </div>
    );
  }

  if (notFound || !event) {
    return (
      <div className="page-shell page-shell-gutters py-[60px] text-center">
        <div className="mb-4 font-head text-[52px]">404</div>
        <p className="mb-6 text-[#666]">Evento não encontrado.</p>
        <Button
          className="neo-hover-lift rounded-none border-2 border-[#1a1a18] bg-brand font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
          onClick={() => router.navigate({ to: "/events" })}
        >
          ← Ver eventos
        </Button>
      </div>
    );
  }

  return (
    <div className="page-shell page-shell-gutters pb-[60px]">
      <EventHeader bestDates={bestDates} event={event} />
      <InviteTab slug={event.slug} />
      <div className="mt-5 px-5">
        <Tabs defaultValue="availability">
          <TabsList className="h-auto w-full justify-start gap-0 rounded-none border-[#1a1a18] border-b-2 bg-transparent p-0">
            {(canManageEvents
              ? (["availability", "results", "archive"] as const)
              : (["availability", "results"] as const)
            ).map((tab) => (
              <TabsTrigger
                className="rounded-none font-bold font-head group-data-[variant=default]/tabs-list:data-[state=active]:shadow-none"
                key={tab}
                value={tab}
              >
                {tab === "availability" && "Disponibilidade"}
                {tab === "results" &&
                  `Melhores datas${bestDates.length > 0 ? ` · ${bestDates.length}` : ""}`}
                {tab === "archive" &&
                  (event.status === "archived" ? "Remover" : "Arquivar")}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent className="mt-7" value="availability">
            <AvailabilityTab
              event={event}
              onSubmitted={setSubmissionRecord}
              submissionRecord={submissionRecord}
            />
          </TabsContent>
          <TabsContent className="mt-7" value="results">
            <ResultsTab
              bestDates={bestDates}
              event={event}
              onSubmitted={setSubmissionRecord}
              submissionRecord={submissionRecord}
            />
          </TabsContent>
          <TabsContent className="mt-7" value="archive">
            <ArchiveTab event={event} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
