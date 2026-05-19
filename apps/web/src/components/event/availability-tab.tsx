import { zodResolver } from "@hookform/resolvers/zod";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { AuthDialog } from "@/components/auth-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { EventResult } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { fmtDate, fmtDateFull, getEventOptionGroups } from "@/lib/date-utils";
import {
  buildSchemaValidatedInvitePayload,
  type InviteAvailabilityFormValues,
  inviteAvailabilityFormSchema,
} from "@/lib/event-form-validation";
import { getInviteErrorMessage } from "@/lib/event-invite-utils";
import {
  useAcceptInviteMutation,
  useUpdateInviteMutation,
} from "@/lib/event-mutations";
import { cn } from "@/lib/utils";
import { HourCarousel } from "./hour-carousel";
import type { SubmissionRecord } from "./types";

interface AvailabilityTabProps {
  event: EventResult;
  onSubmitted: (record: SubmissionRecord) => void;
  submissionRecord: SubmissionRecord | null;
}

export function AvailabilityTab({
  event,
  submissionRecord,
  onSubmitted,
}: AvailabilityTabProps) {
  const eventOptionGroups = getEventOptionGroups(event);
  const hoursByDate = new Map(
    eventOptionGroups.map((group) => [group.date, group.hours])
  );

  const { user } = useAuth();
  const form = useForm<InviteAvailabilityFormValues>({
    defaultValues: { name: user?.name ?? "", selectedHoursByDate: {} },
    mode: "onChange",
    resolver: zodResolver(inviteAvailabilityFormSchema),
  });
  const selectedHoursByDate = form.watch("selectedHoursByDate");
  const [submitError, setSubmitError] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [authDialogState, setAuthDialogState] = useState<{
    open: boolean;
    defaultTab: "cadastrar" | "login";
  }>({ open: false, defaultTab: "login" });
  const acceptInviteMutation = useAcceptInviteMutation();
  const updateInviteMutation = useUpdateInviteMutation();

  const [alreadySubmitted, setAlreadySubmitted] = useState(false);

  const dates = eventOptionGroups.map((group) => group.date);
  const readOnly = event.status !== "active";

  // biome-ignore lint/correctness/useExhaustiveDependencies: event object triggers reset on event change
  useEffect(() => {
    setAlreadySubmitted(false);
    setIsEditing(false);
    setSubmitError("");
    form.reset({ name: user?.name ?? "", selectedHoursByDate: {} });
  }, [event, form, user?.name]);

  const submit = form.handleSubmit(async (values) => {
    setSubmitError("");

    if (isEditing) {
      if (!submissionRecord?.participantId || updateInviteMutation.isPending) {
        return;
      }
      const payload = buildSchemaValidatedInvitePayload(values);
      try {
        await updateInviteMutation.mutateAsync({
          availabilities: payload.availabilities,
          event,
          participantId: submissionRecord.participantId,
        });
        onSubmitted({
          participantId: submissionRecord.participantId,
          selectedHoursByDate: values.selectedHoursByDate,
        });
        setIsEditing(false);
      } catch (err) {
        setSubmitError(getInviteErrorMessage(err));
      }
      return;
    }

    if (acceptInviteMutation.isPending || alreadySubmitted) {
      return;
    }

    const payload = buildSchemaValidatedInvitePayload(values);

    try {
      const result = await acceptInviteMutation.mutateAsync({
        availabilities: payload.availabilities,
        event,
        name: payload.name,
      });
      onSubmitted({
        participantId: result.id,
        selectedHoursByDate: values.selectedHoursByDate,
      });
      setAlreadySubmitted(true);
    } catch (err) {
      setSubmitError(getInviteErrorMessage(err));
    }
  });

  if (readOnly) {
    return (
      <Card className="gap-0 rounded-none border-2 border-[#1a1a18] bg-muted px-0 py-0 text-center">
        <CardContent className="px-5 py-9">
          <p className="font-head font-semibold text-[#888]">
            {event.status === "archived"
              ? "Este evento foi arquivado."
              : "Este evento está encerrado."}
            <br />
            <span className="font-normal text-lg">
              Não é mais possível registrar disponibilidades.
            </span>
          </p>
        </CardContent>
      </Card>
    );
  }

  if (alreadySubmitted && !isEditing) {
    return (
      <Card className="gap-0 rounded-none border-2 border-[#1a1a18] bg-brand px-0 py-0 text-center shadow-[4px_4px_0_#1a1a18]">
        <CardContent className="flex flex-col items-center gap-4 px-5 py-9">
          <div className="text-[44px]">✓</div>
          <p className="font-extrabold font-head text-[22px]">
            Vlw, nos vemos na sessão!
          </p>
        </CardContent>
      </Card>
    );
  }

  const chosenDays = Object.keys(selectedHoursByDate).sort();
  const isPendingSubmit =
    acceptInviteMutation.isPending || updateInviteMutation.isPending;
  let submitLabel = "Confirmar disponibilidade";
  if (isEditing) {
    submitLabel = "Salvar alterações";
  }
  if (isPendingSubmit) {
    submitLabel = "Confirmando...";
  }

  return (
    <form className="flex flex-col gap-6" noValidate onSubmit={submit}>
      {user ? (
        <p className="font-head font-semibold text-[17px]">
          Participando como{" "}
          <span className="text-brand">{user.name || user.email}</span>
        </p>
      ) : (
        <div className="flex gap-2">
          <Button
            className="h-12 flex-1 rounded-none border-2 border-[#1a1a18] bg-brand px-4 font-bold font-head text-[#1a1a18] text-[15px] shadow-[2px_2px_0_#1a1a18]"
            onClick={() =>
              setAuthDialogState({ open: true, defaultTab: "cadastrar" })
            }
            type="button"
          >
            Cadastre-se
          </Button>
          <Button
            className="h-12 flex-1 rounded-none border-2 border-[#1a1a18] bg-background px-4 font-bold font-head text-[#1a1a18] text-[15px] shadow-[2px_2px_0_#1a1a18]"
            onClick={() =>
              setAuthDialogState({ open: true, defaultTab: "login" })
            }
            type="button"
          >
            Entrar
          </Button>
        </div>
      )}

      <Controller
        control={form.control}
        name="selectedHoursByDate"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel className="mb-2.5 font-head font-semibold text-[17px]">
              Selecione os melhores dias para você
              {chosenDays.length > 0 && (
                <span className="ml-2 text-brand">
                  ({chosenDays.length} selecionado
                  {chosenDays.length > 1 ? "s" : ""})
                </span>
              )}
            </FieldLabel>
            <ToggleGroup
              aria-invalid={fieldState.invalid}
              className="grid w-full gap-2 [grid-template-columns:repeat(auto-fill,minmax(68px,1fr))]"
              onValueChange={(values) => {
                const next = Object.fromEntries(
                  values.map((date) => [
                    date,
                    field.value[date] ??
                      String(hoursByDate.get(date)?.[0] ?? 0),
                  ])
                );
                field.onChange(next);
              }}
              type="multiple"
              value={chosenDays}
            >
              {dates.map((date) => (
                <ToggleGroupItem
                  className={cn(
                    "h-12 cursor-pointer rounded-none border-2 border-[#1a1a18] px-1 text-center font-bold font-head text-[16px] transition-all duration-[90ms]",
                    "bg-background shadow-[2px_2px_0_#1a1a18] data-[state=on]:translate-x-0.5 data-[state=on]:translate-y-0.5 data-[state=on]:bg-brand data-[state=on]:shadow-none"
                  )}
                  key={date}
                  value={date}
                >
                  {fmtDate(date)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            {fieldState.invalid && (
              <FieldError
                className="font-medium text-[#d63031] text-[16px]"
                errors={[fieldState.error]}
              />
            )}
          </Field>
        )}
      />

      {chosenDays.length > 0 && (
        <div>
          <div className="mb-2.5 font-head font-semibold text-[17px]">
            Escolha um melhor horário para começar.
          </div>
          <div className="flex flex-col gap-2">
            {chosenDays.map((date) => (
              <div
                className="overflow-hidden border-2 border-[#1a1a18] bg-white"
                key={date}
              >
                <div className="flex items-center justify-between border-[#1a1a18] border-b-2 bg-muted px-3 py-2">
                  <span className="font-bold font-head text-[17px]">
                    {fmtDateFull(date)}
                  </span>
                  <Button
                    aria-label="Remover"
                    className="h-auto p-1 text-[#444] hover:bg-transparent hover:text-[#d63031]"
                    onClick={() => {
                      const { [date]: _, ...rest } = selectedHoursByDate;
                      form.setValue("selectedHoursByDate", rest, {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    }}
                    size="icon"
                    type="button"
                    variant="ghost"
                  >
                    <X className="size-4" strokeWidth={4} />
                  </Button>
                </div>
                <HourCarousel
                  hours={hoursByDate.get(date) ?? []}
                  onChange={(hour) => {
                    form.setValue(
                      "selectedHoursByDate",
                      {
                        ...selectedHoursByDate,
                        [date]: String(hour),
                      },
                      { shouldDirty: true, shouldValidate: true }
                    );
                  }}
                  selected={Number(
                    selectedHoursByDate[date] ??
                      String(hoursByDate.get(date)?.[0] ?? 0)
                  )}
                />
              </div>
            ))}
          </div>
        </div>
      )}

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

      {isEditing && (
        <Button
          className="h-12 w-full rounded-none border-2 border-[#1a1a18] bg-transparent px-6 font-bold font-head text-[#1a1a18] text-[17px]"
          onClick={() => setIsEditing(false)}
          type="button"
          variant="outline"
        >
          Cancelar edição
        </Button>
      )}
      <Button
        className="h-12 w-full rounded-none border-2 border-[#1a1a18] bg-brand px-6 font-bold font-head text-[#1a1a18] text-xl shadow-[4px_4px_0_#1a1a18]"
        disabled={isPendingSubmit}
        type="submit"
      >
        {submitLabel}
      </Button>
      <AuthDialog
        defaultTab={authDialogState.defaultTab}
        onOpenChange={(open) => setAuthDialogState((s) => ({ ...s, open }))}
        open={authDialogState.open}
      />
    </form>
  );
}
