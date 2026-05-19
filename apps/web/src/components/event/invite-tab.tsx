import { useState } from "react";
import { Button } from "@/components/ui/button";
import { env } from "@/env";
import { buildCanonicalUrl } from "@/lib/metadata";
import { cn } from "@/lib/utils";

interface InviteTabProps {
  slug: string;
}

export function InviteTab({ slug }: InviteTabProps) {
  const [copied, setCopied] = useState(false);
  const url = buildCanonicalUrl(env.VITE_WEB_URL, `/events/${slug}`);

  const handleCopy = () => {
    navigator.clipboard?.writeText(url).catch((_e) => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="mx-5">
      <div className="flex items-center gap-2 border-2 border-[#1a1a18] bg-muted px-3 py-2 shadow-[2px_2px_0_#1a1a18]">
        <span className="whitespace-nowrap font-bold font-head text-[#888] text-[15px] uppercase tracking-[0.06em]">
          Link
        </span>
        <span className="flex-1 overflow-hidden text-ellipsis whitespace-nowrap font-body text-[#444] text-[16px]">
          {url}
        </span>
        <Button
          className={cn(
            "h-auto cursor-pointer whitespace-nowrap rounded-none border-[#1a1a18] border-[1.5px] px-2 py-[3px] font-bold font-head text-[15px] text-background tracking-[0.04em] transition-colors duration-200",
            copied ? "bg-brand" : "bg-[#1a1a18]"
          )}
          onClick={handleCopy}
          size="sm"
          type="button"
        >
          {copied ? "✓ Copiado" : "Copiar"}
        </Button>
      </div>
    </div>
  );
}
