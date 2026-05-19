import type { ComponentProps } from "react";
import { DayPicker } from "react-day-picker";
import { cn } from "@/lib/utils";

function Calendar({
  className,
  classNames,
  navLayout = "around",
  showOutsideDays = true,
  ...props
}: ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      className={cn("p-3", className)}
      classNames={{
        button_next:
          "absolute top-0 right-0 z-10 inline-flex size-8 items-center justify-center rounded-none border border-[#1a1a18] bg-white hover:bg-yellow aria-disabled:pointer-events-none aria-disabled:opacity-40",
        button_previous:
          "absolute top-0 left-0 z-10 inline-flex size-8 items-center justify-center rounded-none border border-[#1a1a18] bg-white hover:bg-yellow aria-disabled:pointer-events-none aria-disabled:opacity-40",
        caption_label:
          "block max-w-[10.75rem] truncate text-center font-head font-semibold text-[17px]",
        day: "p-0 text-center",
        day_button:
          "inline-flex size-9 items-center justify-center rounded-none font-body text-[17px] hover:bg-yellow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1a1a18]",
        disabled: "pointer-events-none opacity-40",
        hidden: "invisible",
        month: "relative w-[15.75rem] space-y-3",
        month_caption:
          "relative flex h-8 items-center justify-center px-10 text-center",
        month_grid: "w-full border-collapse",
        months: "flex flex-col",
        nav: "hidden",
        outside: "text-[#888]",
        root: "w-[17.25rem]",
        selected:
          "[&>button]:bg-brand [&>button]:font-bold [&>button]:text-[#1a1a18]",
        today: "[&>button]:border [&>button]:border-[#1a1a18]",
        week: "mt-1 flex w-full",
        weekday:
          "w-9 font-head font-semibold text-[#666] text-[13px] uppercase",
        weekdays: "flex",
        ...classNames,
      }}
      navLayout={navLayout}
      showOutsideDays={showOutsideDays}
      {...props}
    />
  );
}

export { Calendar };
