import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { EventResult } from "@/lib/api";
import { NEO_INPUT, NEO_SHADOW_SM } from "@/lib/styles";
import { cn } from "@/lib/utils";
import { DeleteArchivedEventDialog } from "./delete-archived-event-dialog";

interface ArchivedEventStateProps {
  event: EventResult;
}

interface ArchiveSuccessStateProps {
  onViewEvents: () => void;
}

export function ArchivedEventState({ event }: ArchivedEventStateProps) {
  return (
    <Card className={cn("gap-0 bg-[#1a1a18] px-0 py-0 text-center", NEO_INPUT)}>
      <CardContent className="px-5 py-10">
        <div className="font-head text-background">
          <p className="mb-1.5 font-bold">Evento arquivado.</p>
          <p className="mb-5 text-[#888] text-[17px]">
            Somente leitura. Nenhuma nova disponibilidade será aceita.
          </p>
          <DeleteArchivedEventDialog event={event} />
        </div>
      </CardContent>
    </Card>
  );
}

export function ArchiveSuccessState({
  onViewEvents,
}: ArchiveSuccessStateProps) {
  return (
    <div className="py-5 text-center">
      <Card
        className={cn(
          "mb-6 inline-flex gap-0 bg-[#1a1a18] px-0 py-0 shadow-[4px_4px_0_#e18323]",
          NEO_INPUT
        )}
      >
        <CardContent className="px-7 py-8">
          <div className="font-extrabold font-head text-[22px] text-background">
            Evento arquivado.
          </div>
        </CardContent>
      </Card>
      <div>
        <Button
          className={cn(
            "neo-hover-lift bg-brand font-bold font-head text-[#1a1a18]",
            NEO_INPUT,
            NEO_SHADOW_SM
          )}
          onClick={onViewEvents}
        >
          ← Ver eventos
        </Button>
      </div>
    </div>
  );
}
