import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { fmtDateFull } from "@/lib/date-utils";
import { HourCarousel } from "./hour-carousel";

interface EditHourDialogProps {
  currentHour: number;
  date: string;
  hours: number[];
  onClose: () => void;
  onConfirm: (hour: number) => void;
}

export function EditHourDialog({
  date,
  currentHour,
  onConfirm,
  onClose,
  hours,
}: EditHourDialogProps) {
  const [editingHour, setEditingHour] = useState(currentHour);

  return (
    <Dialog
      onOpenChange={(v) => {
        if (!v) {
          onClose();
        }
      }}
      open
    >
      <DialogContent className="rounded-none border-2 border-[#1a1a18] shadow-[4px_4px_0_#1a1a18]">
        <DialogHeader>
          <DialogTitle className="font-extrabold font-head">
            {fmtDateFull(date)}
          </DialogTitle>
        </DialogHeader>
        <div className="overflow-hidden border-2 border-[#1a1a18]">
          <HourCarousel
            hours={hours}
            onChange={setEditingHour}
            selected={editingHour}
          />
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button
              className="h-12 rounded-none border-2 border-[#1a1a18] font-bold font-head"
              onClick={onClose}
              type="button"
              variant="outline"
            >
              Cancelar
            </Button>
          </DialogClose>
          <Button
            className="h-12 rounded-none border-2 border-[#1a1a18] bg-brand font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
            onClick={() => onConfirm(editingHour)}
            type="button"
          >
            Confirmar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
