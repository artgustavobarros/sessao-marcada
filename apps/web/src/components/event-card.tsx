import type { EventResult } from "@/lib/api";
import { formatEventDatesSummary } from "@/lib/date-utils";
import { NEO_BORDER, NEO_SHADOW_SM } from "@/lib/styles";
import { cn } from "@/lib/utils";
import { StatusBadge } from "./status-badge";

interface EventCardProps {
  event: EventResult;
  onClick: () => void;
  participantCount?: number;
}

export function EventCard({
  event,
  onClick,
  participantCount = 0,
}: EventCardProps) {
  return (
    <button
      className={cn(
        "neo-hover-lift w-full cursor-pointer bg-background p-4 text-left font-[inherit]",
        NEO_BORDER,
        NEO_SHADOW_SM
      )}
      onClick={onClick}
      type="button"
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <h3 className="m-0 font-bold font-head text-xl tracking-[-0.02em]">
          {event.name}
        </h3>
        <StatusBadge status={event.status} />
      </div>
      <div className="flex gap-4 font-body text-[#666] text-[17px]">
        <span>{formatEventDatesSummary(event)}</span>
        <span className="text-[#999]">·</span>
        <span>
          {participantCount} {participantCount === 1 ? "pessoa" : "pessoas"}
        </span>
      </div>
    </button>
  );
}
