import { useState } from "react";
import { FileText, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ContextChipSummary } from "@shared/types/chat";

type ContextChipTrayProps = {
  chips: ContextChipSummary[];
  disabled?: boolean;
  onRemoveChip: (chipId: string) => void;
};

export function ContextChipTray({
  chips,
  disabled = false,
  onRemoveChip,
}: ContextChipTrayProps) {
  const [expandedChipId, setExpandedChipId] = useState<string | null>(null);

  if (chips.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-2" aria-label="即将发送的上下文">
      <div className="flex flex-wrap gap-1.5">
        {chips.map((chip) => {
          const isExpanded = expandedChipId === chip.id;

          return (
            <span
              className={cn(
                "group/chip inline-flex max-w-full items-center gap-1 rounded-md border bg-muted/50 px-2 py-1 text-xs leading-none text-foreground",
                chip.type === "boundary"
                  ? "border-primary/45 bg-primary/10"
                  : "border-border"
              )}
              key={chip.id}
            >
              {chip.type === "file" ? (
                <FileText
                  className="size-3 text-muted-foreground"
                  aria-hidden="true"
                />
              ) : null}
              <button
                type="button"
                className="max-w-52 truncate text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                aria-expanded={isExpanded}
                onClick={() => setExpandedChipId(isExpanded ? null : chip.id)}
              >
                {chip.label}
              </button>
              {chip.removable ? (
                <button
                  type="button"
                  className="rounded-sm text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50"
                  aria-label={`移除上下文 ${chip.label}`}
                  disabled={disabled}
                  onClick={() => onRemoveChip(chip.id)}
                >
                  <X className="size-3" aria-hidden="true" />
                </button>
              ) : null}
            </span>
          );
        })}
      </div>
      {expandedChipId ? (
        <ChipDetail
          chip={chips.find((chip) => chip.id === expandedChipId) ?? null}
        />
      ) : null}
    </div>
  );
}

function ChipDetail({ chip }: { chip: ContextChipSummary | null }) {
  if (!chip) {
    return null;
  }

  return (
    <div className="rounded-md border border-border bg-card px-2.5 py-2 text-xs leading-5 text-muted-foreground">
      <div className="font-medium text-foreground">{chip.label}</div>
      {chip.value ? <div>{chip.value}</div> : null}
      {chip.sourcePath ? (
        <div className="font-mono text-[0.7rem]">{chip.sourcePath}</div>
      ) : null}
    </div>
  );
}
