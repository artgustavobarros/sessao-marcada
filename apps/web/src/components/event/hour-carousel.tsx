import { Button } from "@/components/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";
import { cn } from "@/lib/utils";

interface BaseHourCarouselProps {
  hours: number[];
}

type SingleHourCarouselProps = BaseHourCarouselProps & {
  onChange: (hour: number) => void;
  selected: number;
  type?: "single";
};

type MultipleHourCarouselProps = BaseHourCarouselProps & {
  onChange: (hours: number[]) => void;
  selected: number[];
  type: "multiple";
};

type HourCarouselProps = SingleHourCarouselProps | MultipleHourCarouselProps;

function formatHourValue(hour: number) {
  return String(hour).padStart(2, "0");
}

function hourButtonClassName() {
  return cn(
    "h-12 shrink-0 cursor-pointer whitespace-nowrap rounded-none border-2 border-[#1a1a18] px-3 font-bold font-head text-[#1a1a18] text-[16px] transition-all duration-90 hover:bg-background",
    "bg-background shadow-[2px_2px_0_#1a1a18] aria-pressed:translate-x-0.5 aria-pressed:translate-y-0.5 aria-pressed:bg-brand aria-pressed:shadow-none"
  );
}

function renderHourItems(
  hours: number[],
  isSelected: (hour: number) => boolean,
  onSelect: (hour: number) => void
) {
  return hours.map((hour) => (
    <CarouselItem className="basis-auto pl-1.5" key={hour}>
      <Button
        aria-pressed={isSelected(hour)}
        className={hourButtonClassName()}
        onClick={() => onSelect(hour)}
        type="button"
        variant="ghost"
      >
        {formatHourValue(hour)}:00
      </Button>
    </CarouselItem>
  ));
}

export function HourCarousel(props: HourCarouselProps) {
  return (
    <Carousel
      className="py-2.5"
      opts={{
        align: "start",
        dragFree: true,
      }}
    >
      <CarouselContent>
        {props.type === "multiple"
          ? renderHourItems(
              props.hours,
              (hour) => props.selected.includes(hour),
              (hour) => {
                const next = props.selected.includes(hour)
                  ? props.selected.filter(
                      (selectedHour) => selectedHour !== hour
                    )
                  : [...props.selected, hour];
                props.onChange(next);
              }
            )
          : renderHourItems(
              props.hours,
              (hour) => props.selected === hour,
              props.onChange
            )}
      </CarouselContent>
    </Carousel>
  );
}
