import type { ReactNode } from "react";
import { FileText, Wallpaper } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CanvasPaperPreset } from "@/components/mechanisms/canvas/canvas-paper";
import type { CanvasNodeRef } from "@/components/mechanisms/canvas/canvas-node-placement";

export type PageEditorSection =
  | "content"
  | "decoration"
  | "mechanism"
  | "paper"
  | "slot"
  | "text";

export function PageEditDock({
  activeEditor,
  mechanismSettingsIcon,
  paperPreset,
  selectedCanvasNode,
  showMechanismSettings,
  showContentEditor,
  onOpenContent,
  onOpenMechanism,
  onOpenPaper,
}: {
  activeEditor: PageEditorSection | null;
  mechanismSettingsIcon: ReactNode;
  paperPreset: CanvasPaperPreset;
  selectedCanvasNode: CanvasNodeRef | null;
  showMechanismSettings: boolean;
  showContentEditor: boolean;
  onOpenContent: () => void;
  onOpenMechanism: () => void;
  onOpenPaper: () => void;
}) {
  const selectedLabel =
    selectedCanvasNode?.type === "text"
      ? "文字已选中"
      : selectedCanvasNode?.type === "decoration"
          ? "装饰已选中"
        : "";

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 rounded-lg border border-border bg-card/95 p-1 shadow-sm">
        {showContentEditor ? (
          <DockButton
            active={activeEditor === "content"}
            icon={<FileText className="size-3.5" aria-hidden="true" />}
            label="内容"
            onClick={onOpenContent}
          />
        ) : null}
        <DockButton
          active={activeEditor === "paper"}
          icon={
            <span className="relative inline-grid size-3.5 place-items-center">
              <Wallpaper className="size-3.5" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="absolute -right-1 -top-1 size-2 rounded-full border border-card"
                style={{ backgroundColor: paperPreset.swatch }}
              />
            </span>
          }
          label="纸张"
          onClick={onOpenPaper}
        />
        {showMechanismSettings ? (
          <DockButton
            active={activeEditor === "mechanism"}
            icon={mechanismSettingsIcon}
            label="机关"
            onClick={onOpenMechanism}
          />
        ) : null}
      </div>
      {selectedLabel ? (
        <span className="rounded-full bg-foreground/80 px-2 py-1 text-[0.6875rem] font-medium text-background shadow-sm">
          {selectedLabel}
        </span>
      ) : null}
    </div>
  );
}

function DockButton({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <Button
      aria-pressed={active}
      className="h-8"
      size="sm"
      type="button"
      variant={active ? "secondary" : "ghost"}
      onClick={onClick}
    >
      {icon}
      {label}
    </Button>
  );
}
