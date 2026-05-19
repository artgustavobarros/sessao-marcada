import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { AuthDialog } from "@/components/auth-dialog";
import { EventCard } from "@/components/event-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { env } from "@/env";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { eventQueryKeys } from "@/lib/event-query-cache";
import { applyRouteMetadata, routeMetadata } from "@/lib/metadata";
import { useDialogState } from "@/lib/use-dialog-state";

export const Route = createFileRoute("/events/")({
  component: EventsPage,
});

function EventsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const authDialog = useDialogState();
  const { data: events = [] } = useQuery({
    enabled: Boolean(user),
    queryFn: () => api.getEvents(),
    queryKey: eventQueryKeys.list(),
  });

  useEffect(() => {
    applyRouteMetadata(env.VITE_WEB_URL, routeMetadata.events);
  }, []);

  let content = (
    <Card className="gap-0 rounded-none border-2 border-[#1a1a18] bg-background px-0 py-0 text-center shadow-[4px_4px_0_#1a1a18]">
      <CardContent className="px-5 py-12">
        <p className="mb-5 font-body text-[#888]">
          Entre para ver seus eventos.
        </p>
        <Button
          className="rounded-none border-2 border-[#1a1a18] bg-brand font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
          onClick={() => authDialog.setOpen(true)}
          type="button"
        >
          Entrar
        </Button>
        <AuthDialog
          onOpenChange={authDialog.onOpenChange}
          open={authDialog.open}
        />
      </CardContent>
    </Card>
  );

  if (user && events.length === 0) {
    content = (
      <Card className="gap-0 rounded-none border-2 border-[#1a1a18] bg-background px-0 py-0 text-center shadow-[4px_4px_0_#1a1a18]">
        <CardContent className="px-5 py-12">
          <p className="mb-5 font-body text-[#888]">Nenhum evento ainda.</p>
          <Button
            asChild
            className="rounded-none border-2 border-[#1a1a18] bg-brand font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
          >
            <Link to="/events/new">Criar primeiro evento</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (user && events.length > 0) {
    content = (
      <div className="flex flex-col gap-2.5">
        {events.map((e) => (
          <EventCard
            event={e}
            key={e.id}
            onClick={() =>
              router.navigate({
                to: "/events/$slug",
                params: { slug: e.slug },
              })
            }
            participantCount={e.participants_count}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="page-shell page-shell-gutters pt-8 pb-15">
      <Link
        className="mb-5 flex items-center gap-1 font-head font-semibold text-[#888] text-[17px] no-underline"
        to="/"
      >
        ← Início
      </Link>

      <div className="mb-7 flex items-center justify-between">
        <h1 className="font-extrabold font-head text-[34px] tracking-[-0.04em]">
          Eventos
          <Badge className="relative -top-0.5 ml-2.5 rounded-none border-2 border-[#1a1a18] bg-brand px-2 py-[1px] align-middle font-bold text-lg shadow-[2px_2px_0_#1a1a18]">
            {user ? events.length : 0}
          </Badge>
        </h1>
        <Button
          asChild
          className="neo-hover-lift rounded-none border-2 border-[#1a1a18] bg-brand font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
          size="sm"
        >
          <Link to="/events/new">+ Criar</Link>
        </Button>
      </div>

      {content}
    </div>
  );
}
