import type { ReactNode } from "react";
import {
  AlertCircle,
  CheckCircle2,
  CircleDashed,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Asset } from "@shared/types";
import {
  arrayFieldValues,
  assetTypeLabels,
  fieldText,
  type ReadinessItem,
} from "./workbench-metrics";

export function PanelHeader({
  icon,
  title,
  badge,
}: {
  icon: ReactNode;
  title: string;
  badge: string;
}) {
  return (
    <header className="flex items-center justify-between gap-3">
      <p className="m-0 flex items-center gap-2 text-xs font-medium text-muted-foreground">
        {icon}
        {title}
      </p>
      <Badge variant="outline">{badge}</Badge>
    </header>
  );
}

export function BriefRow({
  icon,
  label,
  value,
  detail,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="grid min-w-0 grid-cols-[96px_minmax(0,1fr)] items-start gap-3 text-sm">
      <span className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="grid min-w-0 gap-1">
        <span className="whitespace-pre-line break-words font-medium leading-6 text-foreground">
          {value}
        </span>
        <span className="whitespace-pre-line break-words text-xs leading-5 text-muted-foreground">
          {detail}
        </span>
      </span>
    </div>
  );
}

export function ReadinessRow({ item }: { item: ReadinessItem }) {
  return (
    <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-xs">
      {item.ready ? (
        <CheckCircle2 className="size-3.5 text-primary" aria-hidden="true" />
      ) : (
        <CircleDashed className="size-3.5 text-muted-foreground" aria-hidden="true" />
      )}
      <span className={item.ready ? "text-foreground" : "text-muted-foreground"}>
        {item.label}
      </span>
    </div>
  );
}

export function StatusLine({ label, value }: { label: string; value: number }) {
  const isClear = value === 0;

  return (
    <div className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <span className={isClear ? "text-primary" : "text-foreground"}>
        {value}
      </span>
    </div>
  );
}

export function ColumnTitle({ title, meta }: { title: string; meta: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="m-0 text-sm font-semibold tracking-normal text-foreground">
        {title}
      </h3>
      <span className="text-xs text-muted-foreground">{meta}</span>
    </div>
  );
}

export function AssetLine({ asset }: { asset: Asset }) {
  const title = fieldText(asset.title) || assetTypeLabels[asset.type];
  const detail =
    fieldText(asset.description) ||
    fieldText(asset.text) ||
    arrayFieldValues(asset.tags).slice(0, 3).join(" / ") ||
    "等待补充描述";

  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-3 py-2.5 text-xs">
      <span className="grid min-w-0 gap-1">
        <span className="truncate font-medium text-foreground">{title}</span>
        <span className="truncate text-muted-foreground">{detail}</span>
      </span>
      <span className="text-muted-foreground">{assetTypeLabels[asset.type]}</span>
    </div>
  );
}

export function CompactMeta({ label, values }: { label: string; values: string[] }) {
  return (
    <div className="flex min-w-0 items-center gap-2 border-t border-border pt-3 text-xs">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <div className="flex min-w-0 flex-wrap gap-1.5">
        {values.slice(0, 5).map((value) => (
          <Badge key={value} variant="secondary">
            {value}
          </Badge>
        ))}
      </div>
    </div>
  );
}

export function EmptyLine({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-dashed border-border px-3 py-4 text-xs leading-5 text-muted-foreground">
      <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

export function SimpleActionPanel({
  body,
  eyebrow,
  icon,
  prompt,
  title,
}: {
  body: string;
  eyebrow: string;
  icon: ReactNode;
  prompt: string;
  title: string;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <div className="grid gap-2">
        <p className="m-0 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {icon}
          {eyebrow}
        </p>
        <h3 className="m-0 text-lg font-semibold tracking-normal">{title}</h3>
        <p className="m-0 text-sm leading-6 text-muted-foreground">{body}</p>
        <p className="m-0 text-sm leading-6 text-foreground">{prompt}</p>
      </div>
    </section>
  );
}
