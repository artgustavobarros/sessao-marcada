import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { EventCard } from "@/components/event-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { env } from "@/env";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { eventQueryKeys } from "@/lib/event-query-cache";
import { applyRouteMetadata, routeMetadata } from "@/lib/metadata";

export const Route = createFileRoute("/")({
  component: HomePage,
});

const STEPS = [
  { n: "01", text: "Crie um evento com nome e janela de datas." },
  { n: "02", text: "Compartilhe o link com os participantes." },
  { n: "03", text: "Cada um marca os dias e horários disponíveis." },
  { n: "04", text: "Veja as melhores datas sugeridas automaticamente." },
];

function HomePage() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: events = [] } = useQuery({
    enabled: Boolean(user),
    queryFn: () => api.getEvents(),
    queryKey: eventQueryKeys.list(),
  });

  useEffect(() => {
    applyRouteMetadata(env.VITE_WEB_URL, routeMetadata.home);
  }, []);

  return (
    <div className="page-shell page-shell-gutters pt-12 pb-15">
      {/* Hero */}
      <div className="mb-13">
        <Badge className="mb-5 rounded-none border-2 border-[#1a1a18] bg-yellow px-2.5 py-1 font-bold font-head text-[#1a1a18] text-sm uppercase tracking-[0.08em]">
          Agendador de grupo
        </Badge>

        <h1 className="mb-5 font-extrabold font-head text-7xl leading-14 tracking-[-0.04em]">
          Encontre o<br />
          melhor horário
          <br />
          <span className="text-brand">para todo mundo.</span>
        </h1>

        <p className="mb-8 font-body text-[#555] text-xl leading-[1.65]">
          Crie um evento, compartilhe o link. Cada participante marca sua
          disponibilidade e você vê quando todo mundo pode se encontrar.
        </p>

        <div className="flex flex-wrap gap-3">
          <Button
            asChild
            className="neo-hover-lift h-auto rounded-none border-2 border-[#1a1a18] bg-brand px-6 py-[14px] font-bold font-head text-[#1a1a18] text-xl shadow-[2px_2px_0_#1a1a18]"
          >
            <Link to="/events/new">Criar evento →</Link>
          </Button>
          <Button
            asChild
            className="neo-hover-lift h-auto rounded-none border-2 border-[#1a1a18] bg-background px-6 py-[14px] font-bold font-head text-[#1a1a18] text-xl shadow-[2px_2px_0_#1a1a18]"
            variant="outline"
          >
            <Link to="/events">Ver eventos</Link>
          </Button>
        </div>
      </div>

      {/* How it works */}
      <div className="mb-12">
        <div className="flex flex-col gap-0.5">
          {STEPS.map(({ n, text }) => (
            <div
              className="flex items-baseline gap-3.5 border-[#e0dfdb] border-b py-3"
              key={n}
            >
              <span className="min-w-5.5 font-extrabold font-head text-brand tracking-[0.03em]">
                {n}
              </span>
              <span className="font-body text-[#444] text-lg leading-normal">
                {text}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent events */}
      {events.length > 0 && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-bold font-head text-[19px] tracking-[-0.01em]">
              Eventos recentes
            </h2>
            <Link
              className="cursor-pointer border-none bg-transparent font-head font-semibold text-[17px] text-brand underline"
              to="/events"
            >
              Ver todos
            </Link>
          </div>
          <div className="flex flex-col gap-2.5">
            {events.slice(0, 3).map((e) => (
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
        </div>
      )}
    </div>
  );
}
