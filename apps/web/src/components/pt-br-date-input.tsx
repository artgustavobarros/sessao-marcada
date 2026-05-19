import { ptBR } from "date-fns/locale";
import { CalendarIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  formatDateForDisplay,
  maskPtBrDate,
  parseApiDateToLocalDate,
  parsePtBrDate,
  toDateInputValue,
} from "@/lib/date-utils";

interface PtBrDateInputProps {
  calendarButtonLabel: string;
  className?: string;
  onChange: (value: string) => void;
  value: string;
}

export function PtBrDateInput({
  calendarButtonLabel,
  className,
  onChange,
  value,
}: PtBrDateInputProps) {
  const selectedDate = parseApiDateToLocalDate(value);
  const [displayValue, setDisplayValue] = useState(formatDateForDisplay(value));
  const [calendarOpen, setCalendarOpen] = useState(false);

  useEffect(() => {
    if (value && parsePtBrDate(displayValue) !== value) {
      setDisplayValue(formatDateForDisplay(value));
    }
  }, [displayValue, value]);

  return (
    <div className="relative flex min-w-0">
      <Popover onOpenChange={setCalendarOpen} open={calendarOpen}>
        <PopoverTrigger asChild>
          <Button
            aria-label={calendarButtonLabel}
            className="h-12 w-12 shrink-0 rounded-none border-2 border-[#1a1a18] border-r-0 bg-white px-0 text-[#1a1a18] hover:bg-yellow"
            size="icon"
            type="button"
            variant="outline"
          >
            <CalendarIcon aria-hidden="true" className="size-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-auto rounded-none border-2 border-[#1a1a18] bg-white p-0 shadow-[4px_4px_0_#1a1a18]"
        >
          <Calendar
            locale={ptBR}
            mode="single"
            onSelect={(date) => {
              if (!date) {
                return;
              }
              onChange(toDateInputValue(date));
              setCalendarOpen(false);
            }}
            selected={selectedDate}
          />
        </PopoverContent>
      </Popover>
      <Input
        className={className}
        inputMode="numeric"
        onChange={(e) => {
          const nextDisplay = maskPtBrDate(e.target.value);
          setDisplayValue(nextDisplay);
          onChange(parsePtBrDate(nextDisplay));
        }}
        placeholder="dd/mm/aaaa"
        value={displayValue}
      />
    </div>
  );
}
