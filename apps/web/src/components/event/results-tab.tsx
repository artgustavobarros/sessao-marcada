import { Settings } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle as UICardTitle,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import type { BestDateResult, EventResult } from "@/lib/api";
import { fmtDateFull, getEventHoursForDate } from "@/lib/date-utils";
import { useUpdateInviteMutation } from "@/lib/event-mutations";
import { cn } from "@/lib/utils";
import { EditHourDialog } from "./edit-hour-dialog";
import type { SubmissionRecord } from "./types";

interface ResultsTabProps {
  bestDates: BestDateResult[];
  event: EventResult;
  onSubmitted: (record: SubmissionRecord) => void;
  submissionRecord: SubmissionRecord | null;
}

const TIER_MAP = {
  perfect_match: { label: "Combinação Perfeita", bg: "bg-brand", icon: "★" },
  day_and_hour: { label: "Dia e Hora", bg: "bg-yellow", icon: "◉" },
  day_only: { label: "Só o Dia", bg: "bg-muted", icon: "○" },
} as const;

function ResultCardMenu({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          aria-label="Opções"
          className="h-auto p-1 text-[#444] hover:bg-black/10 hover:text-[#1a1a18]"
          size="icon"
          type="button"
          variant="ghost"
        >
          <Settings />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-auto min-w-[120px] rounded-none border-2 border-[#1a1a18] bg-white p-0 shadow-[3px_3px_0_#1a1a18]"
      >
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="rounded-none px-4 py-2.5 font-bold font-head text-[15px] focus:bg-muted"
            onSelect={onEdit}
          >
            Editar
          </DropdownMenuItem>
          <DropdownMenuItem
            className="rounded-none px-4 py-2.5 font-bold font-head text-[15px]"
            onSelect={onDelete}
            variant="destructive"
          >
            Remover
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ResultsTab({
  bestDates,
  event,
  submissionRecord,
  onSubmitted,
}: ResultsTabProps) {
  const [editingResult, setEditingResult] = useState<{
    date: string;
    currentHour: number;
  } | null>(null);
  const updateInviteMutation = useUpdateInviteMutation();

  const storedHours = submissionRecord?.selectedHoursByDate ?? null;

  const handleEdit = async (date: string, newHour: number) => {
    if (!(submissionRecord?.participantId && storedHours)) {
      return;
    }
    const updated = { ...storedHours, [date]: String(newHour) };
    const availabilities = Object.entries(updated)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, h]) => ({ date: d, startHour: Number(h) }));
    await updateInviteMutation.mutateAsync({
      availabilities,
      event,
      participantId: submissionRecord.participantId,
    });
    onSubmitted({
      participantId: submissionRecord.participantId,
      selectedHoursByDate: updated,
    });
    setEditingResult(null);
  };

  const handleDelete = async (date: string) => {
    if (!(submissionRecord?.participantId && storedHours)) {
      return;
    }
    const { [date]: _, ...rest } = storedHours;
    const availabilities = Object.entries(rest)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([d, h]) => ({ date: d, startHour: Number(h) }));
    await updateInviteMutation.mutateAsync({
      availabilities,
      event,
      participantId: submissionRecord.participantId,
    });
    onSubmitted({
      participantId: submissionRecord.participantId,
      selectedHoursByDate: rest,
    });
  };

  if (!bestDates.length) {
    return (
      <Card className="gap-0 rounded-none border-2 border-[#1a1a18] bg-background px-0 py-0 text-center text-[#999] shadow-[4px_4px_0_#1a1a18]">
        <CardContent className="px-5 py-10">
          <Empty className="gap-1.5 rounded-none border-0 p-0 md:p-0">
            <EmptyHeader className="gap-1.5">
              <EmptyTitle className="font-head font-semibold text-[#999]">
                Nenhuma disponibilidade ainda.
              </EmptyTitle>
              <EmptyDescription className="text-[17px]">
                Compartilhe o link para que as pessoas marquem seus horários.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="font-body text-[#888] text-[17px]">
        {bestDates[0].totalParticipants}{" "}
        {bestDates[0].totalParticipants === 1
          ? "participante registrado"
          : "participantes registrados"}
        {" · "}até 3 melhores datas
      </p>
      {bestDates.map((result) => {
        const tc = TIER_MAP[result.tier];
        const pct = Math.round((result.count / result.totalParticipants) * 100);
        const participantHour = storedHours?.[result.date];
        const canManage =
          participantHour !== undefined &&
          submissionRecord?.participantId != null;
        return (
          <Card
            className="gap-0 overflow-hidden rounded-none border-2 border-[#1a1a18] bg-background py-0 shadow-[4px_4px_0_#1a1a18]"
            key={`${result.tier}-${result.date}-${result.startHour ?? "all"}`}
          >
            <CardHeader
              className={cn(
                "flex flex-row items-center justify-between border-[#1a1a18] border-b-2 px-3.5 py-2",
                tc.bg
              )}
            >
              <div className="flex items-center gap-2">
                <span className="text-lg">{tc.icon}</span>
                <UICardTitle className="font-extrabold font-head text-[15px] uppercase tracking-[0.07em]">
                  {tc.label}
                </UICardTitle>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-bold font-head text-[16px]">
                  {result.count}/{result.totalParticipants}
                </span>
                {canManage && (
                  <ResultCardMenu
                    onDelete={() => handleDelete(result.date)}
                    onEdit={() =>
                      setEditingResult({
                        date: result.date,
                        currentHour: Number(participantHour),
                      })
                    }
                  />
                )}
              </div>
            </CardHeader>
            <CardContent className="bg-background p-4">
              <div className="mb-0.5 font-extrabold font-head text-2xl tracking-[-0.03em]">
                {fmtDateFull(result.date)}
                {result.startHour != null && (
                  <span className="ml-2.5 font-extrabold text-brand">
                    {String(result.startHour).padStart(2, "0")}:00
                  </span>
                )}
              </div>
              <Progress
                className="my-2.5 h-1.5 rounded-none border border-[#ccc] bg-[#e0dfdb] [&_[data-slot=progress-indicator]]:bg-brand"
                value={pct}
              />
              <div className="flex flex-wrap gap-1.5">
                {result.participants.map((pname) => (
                  <span
                    className="border-[#1a1a18] border-[1.5px] bg-yellow px-2.5 py-[3px] font-bold font-head text-[16px]"
                    key={pname}
                  >
                    {pname}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>
        );
      })}
      {editingResult && (
        <EditHourDialog
          currentHour={editingResult.currentHour}
          date={editingResult.date}
          hours={getEventHoursForDate(event, editingResult.date)}
          onClose={() => setEditingResult(null)}
          onConfirm={(hour) => handleEdit(editingResult.date, hour)}
        />
      )}
    </div>
  );
}
