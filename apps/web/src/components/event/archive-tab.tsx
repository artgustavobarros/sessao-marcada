import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { EventResult } from "@/lib/api";
import { getLocalizedApiErrorMessage } from "@/lib/api-errors";
import { useArchiveEventMutation } from "@/lib/event-mutations";
import { NEO_INPUT, NEO_SHADOW_SM } from "@/lib/styles";
import { cn } from "@/lib/utils";
import {
  ArchivedEventState,
  ArchiveSuccessState,
} from "./archive-event-states";

interface ArchiveTabProps {
  event: EventResult;
}

export function ArchiveTab({ event }: ArchiveTabProps) {
  const router = useRouter();
  const [submitError, setSubmitError] = useState("");
  const [done, setDone] = useState(false);
  const archiveEventMutation = useArchiveEventMutation();

  if (event.status === "archived" && !archiveEventMutation.isPending) {
    return <ArchivedEventState event={event} />;
  }

  if (done) {
    return (
      <ArchiveSuccessState
        onViewEvents={() => router.navigate({ to: "/events" })}
      />
    );
  }

  const handle = async () => {
    setSubmitError("");
    if (archiveEventMutation.isPending) {
      return;
    }
    try {
      await archiveEventMutation.mutateAsync({ event });
      setDone(true);
    } catch (err) {
      setSubmitError(
        getLocalizedApiErrorMessage(
          err,
          "archive-event",
          "Erro ao arquivar evento."
        )
      );
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <Alert className="rounded-none border-2 border-brand bg-[#fff8e8] px-4 py-3.5 shadow-[3px_3px_0_#e18323]">
        <AlertTitle className="mb-1 font-bold font-head text-lg">
          Arquivar evento
        </AlertTitle>
        <AlertDescription className="font-body text-[#666] text-[17px] leading-normal">
          Após arquivado, o evento para de aceitar novas disponibilidades. Os
          resultados permanecem visíveis. <strong>Ação irreversível.</strong>
        </AlertDescription>
      </Alert>
      {submitError && (
        <Alert
          className="rounded-none border-2 border-[#d63031] bg-[#ffe8e8] px-3 py-2.5"
          variant="destructive"
        >
          <AlertDescription className="font-head font-semibold text-[#d63031] text-[17px]">
            {submitError}
          </AlertDescription>
        </Alert>
      )}
      <Button
        className={cn(
          "h-auto w-full bg-[#d63031] px-6 py-3 font-bold font-head text-[19px] text-background",
          NEO_INPUT,
          NEO_SHADOW_SM
        )}
        disabled={archiveEventMutation.isPending}
        onClick={handle}
        type="button"
      >
        {archiveEventMutation.isPending ? "Arquivando..." : "Arquivar evento"}
      </Button>
    </div>
  );
}
