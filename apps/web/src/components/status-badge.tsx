import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Status = "active" | "finished" | "archived";

const STATUS_MAP: Record<Status, { label: string; className: string }> = {
  active: { label: "Ativo", className: "bg-brand text-[#1a1a18]" },
  finished: { label: "Encerrado", className: "bg-[#c8c7c0] text-[#1a1a18]" },
  archived: { label: "Arquivado", className: "bg-[#1a1a18] text-background" },
};

export function StatusBadge({ status }: { status: Status }) {
  const cfg = STATUS_MAP[status] ?? STATUS_MAP.active;
  return (
    <Badge
      className={cn(
        "rounded-none border-[#1a1a18] border-[1.5px] px-2 py-[3px] font-bold font-head text-[14px] uppercase tracking-[0.07em]",
        cfg.className
      )}
      variant="outline"
    >
      {cfg.label}
    </Badge>
  );
}
