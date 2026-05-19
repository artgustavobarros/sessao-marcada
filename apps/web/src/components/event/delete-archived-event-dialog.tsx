import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { EventResult } from "@/lib/api";
import { getLocalizedApiErrorMessage } from "@/lib/api-errors";
import { useDeleteEventMutation } from "@/lib/event-mutations";
import {
  NEO_BORDER,
  NEO_INPUT,
  NEO_SHADOW_MD,
  NEO_SHADOW_SM,
} from "@/lib/styles";
import { useDialogState } from "@/lib/use-dialog-state";
import { cn } from "@/lib/utils";

interface DeleteArchivedEventDialogProps {
  event: EventResult;
}

export function DeleteArchivedEventDialog({
  event,
}: DeleteArchivedEventDialogProps) {
  const router = useRouter();
  const dialog = useDialogState();
  const [submitError, setSubmitError] = useState("");
  const deleteEventMutation = useDeleteEventMutation();

  const reset = () => {
    setSubmitError("");
    deleteEventMutation.reset();
  };

  const handleOpenChange = (nextOpen: boolean) => {
    dialog.onOpenChange(nextOpen);
    if (!nextOpen) {
      reset();
    }
  };

  const handleDelete = async () => {
    setSubmitError("");
    if (deleteEventMutation.isPending) {
      return;
    }

    try {
      await deleteEventMutation.mutateAsync({ event });
      router.navigate({ to: "/events" });
    } catch (err) {
      setSubmitError(
        getLocalizedApiErrorMessage(
          err,
          "delete-event",
          "Erro ao excluir evento."
        )
      );
    }
  };

  return (
    <Dialog onOpenChange={handleOpenChange} open={dialog.open}>
      <DialogTrigger asChild>
        <Button
          className="rounded-none border-2 border-background bg-[#d63031] font-bold font-head text-background shadow-[2px_2px_0_#e18323]"
          type="button"
        >
          Remover permanentemente
        </Button>
      </DialogTrigger>
      <DialogContent className={cn("rounded-none", NEO_BORDER, NEO_SHADOW_MD)}>
        <div className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle className="font-extrabold font-head">
              Excluir evento arquivado
            </DialogTitle>
            <DialogDescription className="font-body text-[#666]">
              Esta ação remove o evento arquivado definitivamente. Esta operação
              é irreversível.
            </DialogDescription>
          </DialogHeader>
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
          <DialogFooter>
            <DialogClose asChild>
              <Button
                className={cn(NEO_INPUT, "font-bold font-head")}
                disabled={deleteEventMutation.isPending}
                type="button"
                variant="outline"
              >
                Cancelar
              </Button>
            </DialogClose>
            <Button
              className={cn(
                "bg-[#d63031] font-bold font-head text-background",
                NEO_INPUT,
                NEO_SHADOW_SM
              )}
              disabled={deleteEventMutation.isPending}
              onClick={handleDelete}
              type="button"
            >
              {deleteEventMutation.isPending
                ? "Excluindo..."
                : "Excluir definitivamente"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
