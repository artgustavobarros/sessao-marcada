import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { HourCarousel } from "@/components/event/hour-carousel";
import { PtBrDateInput } from "@/components/pt-br-date-input";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { env } from "@/env";
import { getLocalizedApiErrorMessage } from "@/lib/api-errors";
import {
  addDays,
  fmtDateFull,
  formatHour,
  toDateInputValue,
} from "@/lib/date-utils";
import {
  type CreateEventFormValues,
  createEventFormSchema,
} from "@/lib/event-form-validation";
import { useCreateEventMutation } from "@/lib/event-mutations";
import { toEventSlotStartIso } from "@/lib/event-timezone";
import { applyRouteMetadata, routeMetadata } from "@/lib/metadata";

export const Route = createFileRoute("/events/new")({
  component: CreateEventPage,
});

const HOURS = Array.from({ length: 24 }, (_, i) => i);

function toDateTimeOptions(selectedHoursByDate: Record<string, string[]>) {
  return Object.entries(selectedHoursByDate)
    .sort(([a], [b]) => a.localeCompare(b))
    .flatMap(([date, hours]) =>
      [...hours]
        .sort((a, b) => Number(a) - Number(b))
        .map((hour) => ({
          date,
          slot_start_at: toEventSlotStartIso(date, Number(hour)),
          startHour: Number(hour),
        }))
    );
}

function CreateEventPage() {
  const router = useRouter();
  const todayDate = new Date();
  const today = toDateInputValue(todayDate);
  const suggestedNextDate = toDateInputValue(addDays(todayDate, 1));

  const [error, setError] = useState("");
  const [pendingDate, setPendingDate] = useState(suggestedNextDate);
  const createEventMutation = useCreateEventMutation();

  useEffect(() => {
    applyRouteMetadata(env.VITE_WEB_URL, routeMetadata.createEvent);
  }, []);

  const form = useForm<CreateEventFormValues>({
    defaultValues: {
      name: "",
      selectedHoursByDate: {
        [today]: ["09"],
      },
    },
    mode: "onChange",
    resolver: zodResolver(createEventFormSchema),
  });

  const watchedValues = form.watch();
  const selectedHoursByDate = watchedValues.selectedHoursByDate ?? {};
  const selectedDates = Object.keys(selectedHoursByDate).sort();
  const optionCount = toDateTimeOptions(selectedHoursByDate).length;
  const showPreview = watchedValues.name.trim() && optionCount > 0;

  const addDate = () => {
    if (!pendingDate) {
      return;
    }
    form.setValue(
      "selectedHoursByDate",
      {
        ...selectedHoursByDate,
        [pendingDate]: selectedHoursByDate[pendingDate] ?? ["09"],
      },
      { shouldDirty: true, shouldValidate: true }
    );
  };

  const removeDate = (date: string) => {
    const { [date]: _, ...rest } = selectedHoursByDate;
    form.setValue("selectedHoursByDate", rest, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setError("");

    try {
      const event = await createEventMutation.mutateAsync({
        name: values.name.trim(),
        date_time_options: toDateTimeOptions(values.selectedHoursByDate),
      });
      router.navigate({ to: "/events/$slug", params: { slug: event.slug } });
    } catch (err) {
      setError(
        getLocalizedApiErrorMessage(
          err,
          "create-event",
          "Erro ao criar evento."
        )
      );
    }
  });

  return (
    <div className="page-shell page-shell-gutters pt-8 pb-[60px]">
      <Button
        className="mb-6 h-auto cursor-pointer items-center gap-1 border-none bg-transparent px-0 py-0 font-head font-semibold text-[#888] text-[17px] hover:bg-transparent hover:text-[#888]"
        onClick={() => router.navigate({ to: "/events" })}
        type="button"
        variant="ghost"
      >
        ← Eventos
      </Button>

      <div className="mb-8">
        <h1 className="mb-2 font-extrabold font-head text-[34px] tracking-[-0.04em]">
          Novo evento
        </h1>
        <p className="font-body text-[#666] text-lg leading-normal">
          Escolha somente as datas e horários que fazem parte do evento.
        </p>
      </div>

      <form noValidate onSubmit={onSubmit}>
        <div className="flex flex-col gap-5">
          <Controller
            control={form.control}
            name="name"
            render={({ field, fieldState }) => (
              <Field className="gap-1.5" data-invalid={fieldState.invalid}>
                <FieldLabel
                  className="font-head font-semibold text-[17px] tracking-[0.02em]"
                  htmlFor={field.name}
                >
                  Nome do evento
                </FieldLabel>
                <Input
                  {...field}
                  aria-invalid={fieldState.invalid}
                  autoFocus
                  className="h-12 rounded-none border-2 border-[#1a1a18] font-body text-[19px]"
                  id={field.name}
                  placeholder="Ex: Reunião de Time"
                />
                {fieldState.invalid && (
                  <FieldError
                    className="font-medium text-[#d63031] text-[16px]"
                    errors={[fieldState.error]}
                  />
                )}
              </Field>
            )}
          />

          <Controller
            control={form.control}
            name="selectedHoursByDate"
            render={({ fieldState }) => (
              <Field className="gap-3" data-invalid={fieldState.invalid}>
                <FieldLabel className="font-head font-semibold text-[17px] tracking-[0.02em]">
                  Datas e horários
                </FieldLabel>
                <div className="flex flex-col gap-2.5 sm:grid sm:grid-cols-[1fr_auto]">
                  <PtBrDateInput
                    calendarButtonLabel="Abrir calendário para adicionar data"
                    className="h-12 rounded-none border-2 border-[#1a1a18] font-body"
                    onChange={setPendingDate}
                    value={pendingDate}
                  />
                  <Button
                    className="h-12 rounded-none border-2 border-[#1a1a18] bg-brand px-5 font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
                    onClick={addDate}
                    type="button"
                  >
                    Adicionar
                  </Button>
                </div>

                <div className="flex flex-col gap-3">
                  {selectedDates.map((date) => (
                    <div
                      className="overflow-hidden border-2 border-[#1a1a18] bg-white"
                      key={date}
                    >
                      <div className="flex items-center justify-between border-[#1a1a18] border-b-2 bg-muted px-3 py-2">
                        <span className="font-bold font-head text-[17px]">
                          {fmtDateFull(date)}
                        </span>
                        <Button
                          aria-label="Remover data"
                          className="h-auto p-1 text-[#444] hover:bg-transparent hover:text-[#d63031]"
                          onClick={() => removeDate(date)}
                          size="icon"
                          type="button"
                          variant="ghost"
                        >
                          <X className="size-4" strokeWidth={4} />
                        </Button>
                      </div>
                      <HourCarousel
                        hours={HOURS}
                        onChange={(hours) => {
                          form.setValue(
                            "selectedHoursByDate",
                            {
                              ...selectedHoursByDate,
                              [date]: hours.map((hour) =>
                                String(hour).padStart(2, "0")
                              ),
                            },
                            { shouldDirty: true, shouldValidate: true }
                          );
                        }}
                        selected={(selectedHoursByDate[date] ?? []).map(Number)}
                        type="multiple"
                      />
                    </div>
                  ))}
                </div>

                {fieldState.invalid && (
                  <FieldError
                    className="font-medium text-[#d63031] text-[16px]"
                    errors={[fieldState.error]}
                  />
                )}
              </Field>
            )}
          />

          {showPreview && (
            <Card className="gap-0 rounded-none border-2 border-[#1a1a18] bg-yellow p-0 py-0 shadow-[2px_2px_0_#1a1a18]">
              <CardContent className="p-3.5">
                <div className="mb-1.5 font-bold font-head text-[#666] text-[15px] uppercase tracking-[0.08em]">
                  Pré-visualização
                </div>
                <div className="font-bold font-head text-xl tracking-[-0.02em]">
                  {watchedValues.name.trim()}
                </div>
                <div className="mt-2 flex flex-col gap-1 font-body text-[#555] text-[17px]">
                  {selectedDates.map((date) => (
                    <span key={date}>
                      {fmtDateFull(date)} ·{" "}
                      {[...(selectedHoursByDate[date] ?? [])]
                        .sort((a, b) => Number(a) - Number(b))
                        .map((hour) => formatHour(Number(hour)))
                        .join(", ")}
                    </span>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          <div className="pt-1">
            {error && (
              <Alert
                className="mb-3 rounded-none border-2 border-[#d63031] bg-[#ffe8e8] px-3 py-2.5"
                variant="destructive"
              >
                <AlertDescription className="font-medium text-[#d63031] text-[16px]">
                  {error}
                </AlertDescription>
              </Alert>
            )}
            <Button
              className="h-12 w-full rounded-none border-2 border-[#1a1a18] bg-brand px-6 font-bold font-head text-[#1a1a18] text-xl shadow-[4px_4px_0_#1a1a18]"
              disabled={createEventMutation.isPending}
              type="submit"
            >
              {createEventMutation.isPending ? "Criando..." : "Criar evento →"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
