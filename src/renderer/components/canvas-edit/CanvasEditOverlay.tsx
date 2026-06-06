import type {
  CSSProperties,
  MouseEventHandler,
  PointerEventHandler,
  ReactNode,
} from "react";
import { PenLine, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type CanvasEditTone = "content" | "empty" | "selected" | "tool";

export function canvasEditFrameClassName({
  selected = false,
  tone = "content",
}: {
  selected?: boolean;
  tone?: CanvasEditTone;
} = {}) {
  return cn(
    "rounded-md border border-dashed outline-none transition-colors",
    tone === "empty"
      ? "border-amber-500/70 bg-amber-100/25"
      : "border-primary/45 bg-primary/[0.04]",
    "hover:border-primary/70 hover:bg-primary/[0.07]",
    selected
      ? "border-solid border-primary bg-primary/[0.1] shadow-[0_0_0_2px_rgba(20,121,111,0.18)]"
      : ""
  );
}

export function CanvasEditLabel({
  className,
  icon: Icon = PenLine,
  meta,
  style,
  text,
  tone = "content",
}: {
  className?: string;
  icon?: LucideIcon | null;
  meta?: string;
  style?: CSSProperties;
  text: string;
  tone?: CanvasEditTone;
}) {
  return (
    <span
      className={canvasEditLabelClassName({ className, tone })}
      data-canvas-edit-label="true"
      style={style}
    >
      {Icon ? <CanvasEditLabelIcon icon={Icon} tone={tone} /> : null}
      <CanvasEditLabelText meta={meta} text={text} />
    </span>
  );
}

export function CanvasEditLabelButton({
  className,
  icon: Icon = PenLine,
  meta,
  onClick,
  style,
  text,
  tone = "content",
  ...buttonProps
}: {
  "aria-label": string;
  className?: string;
  icon?: LucideIcon | null;
  meta?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  style?: CSSProperties;
  text: string;
  tone?: CanvasEditTone;
}) {
  return (
    <button
      {...buttonProps}
      className={canvasEditLabelClassName({
        className,
        interactive: true,
        tone,
      })}
      data-canvas-edit-label="true"
      style={style}
      type="button"
      onClick={onClick}
    >
      {Icon ? <CanvasEditLabelIcon icon={Icon} tone={tone} /> : null}
      <CanvasEditLabelText meta={meta} text={text} />
    </button>
  );
}

export function CanvasEditIconButton({
  className,
  icon: Icon = PenLine,
  onClick,
  onPointerDown,
  style,
  tone = "content",
  ...buttonProps
}: {
  "aria-label": string;
  className?: string;
  icon?: LucideIcon;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  onPointerDown?: PointerEventHandler<HTMLButtonElement>;
  style?: CSSProperties;
  tone?: CanvasEditTone;
}) {
  return (
    <button
      {...buttonProps}
      className={cn(
        "pointer-events-auto inline-grid size-8 place-items-center rounded-md border bg-card/95 text-foreground shadow-sm backdrop-blur outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/40",
        tone === "empty" ? "border-amber-500/45" : "border-primary/30",
        className
      )}
      data-canvas-edit-label="true"
      style={style}
      type="button"
      onClick={onClick}
      onPointerDown={onPointerDown}
    >
      <Icon
        className={cn(
          "size-4",
          tone === "empty" ? "text-amber-700" : "text-primary"
        )}
        aria-hidden="true"
      />
    </button>
  );
}

export function CanvasEditToolbar({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border border-border bg-card/95 p-0.5 shadow-sm backdrop-blur",
        className
      )}
      data-canvas-edit-toolbar="true"
      onPointerDown={(event) => event.stopPropagation()}
    >
      {children}
    </div>
  );
}

export function CanvasEditToolbarLabel({
  className,
  icon: Icon = PenLine,
  text,
  tone = "content",
}: {
  className?: string;
  icon?: LucideIcon | null;
  text: string;
  tone?: CanvasEditTone;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 max-w-[8rem] items-center gap-1.5 rounded px-2 text-[0.6875rem] font-medium text-foreground",
        className
      )}
      data-canvas-edit-toolbar-label="true"
    >
      {Icon ? <CanvasEditLabelIcon icon={Icon} tone={tone} /> : null}
      <span className="truncate">{text}</span>
    </span>
  );
}

export function CanvasEditToolbarButton({
  destructive = false,
  icon: Icon,
  onClick,
  onPointerDown,
  title,
}: {
  destructive?: boolean;
  icon: LucideIcon;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  onPointerDown?: PointerEventHandler<HTMLButtonElement>;
  title: string;
}) {
  return (
    <button
      aria-label={title}
      className={cn(
        "grid size-7 place-items-center rounded text-foreground transition-colors hover:bg-muted",
        destructive ? "text-destructive hover:bg-destructive/10" : ""
      )}
      title={title}
      type="button"
      onClick={onClick}
      onPointerDown={onPointerDown}
    >
      <Icon className="size-3.5" aria-hidden="true" />
    </button>
  );
}

export function CanvasEditScaleHandle({
  className,
  onPointerDown,
  title,
}: {
  className?: string;
  onPointerDown: PointerEventHandler<HTMLButtonElement>;
  title: string;
}) {
  return (
    <button
      aria-label={title}
      className={cn(
        "pointer-events-auto absolute -bottom-2 -right-2 size-4 rounded-[4px] border border-primary bg-card shadow-sm",
        className
      )}
      title={title}
      type="button"
      onPointerDown={onPointerDown}
    />
  );
}

export function CanvasEditBadge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center rounded-md border border-border bg-card/95 px-2 text-[0.6875rem] font-medium text-foreground shadow-sm backdrop-blur",
        className
      )}
      data-canvas-edit-badge="true"
    >
      {children}
    </span>
  );
}

export function CanvasEditItemChip({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center overflow-hidden rounded-md border border-border bg-card/95 text-[0.6875rem] font-semibold text-foreground shadow-sm backdrop-blur",
        className
      )}
      data-canvas-edit-chip="true"
    >
      {children}
    </span>
  );
}

function canvasEditLabelClassName({
  className,
  interactive = false,
  tone,
}: {
  className?: string;
  interactive?: boolean;
  tone: CanvasEditTone;
}) {
  return cn(
    "inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-md border bg-card/95 px-2 text-left text-[0.6875rem] font-medium text-foreground shadow-sm backdrop-blur",
    tone === "empty" ? "border-amber-500/45" : "border-primary/30",
    interactive
      ? "pointer-events-auto outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/40"
      : "",
    className
  );
}

function CanvasEditLabelIcon({
  icon: Icon,
  tone,
}: {
  icon: LucideIcon;
  tone: CanvasEditTone;
}) {
  return (
    <Icon
      className={cn(
        "size-3.5 shrink-0",
        tone === "empty" ? "text-amber-700" : "text-primary"
      )}
      aria-hidden="true"
    />
  );
}

function CanvasEditLabelText({
  meta,
  text,
}: {
  meta?: string;
  text: string;
}) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {meta ? (
        <span className="shrink-0 text-muted-foreground">{meta}</span>
      ) : null}
      {text ? <span className="min-w-0 truncate">{text}</span> : null}
    </span>
  );
}
