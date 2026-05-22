import { Check } from "lucide-react";
import {
  canvasPaperPresets,
  getPagePaperPresetId,
  type CanvasPaperPreset,
} from "@/components/mechanisms/canvas-paper";
import type {
  CanvasPaperPresetId,
  NepalProjectDocument,
  Page,
} from "@shared/types";

export function PagePaperEditor({
  onProjectDocumentChange,
  page,
  projectDocument,
  projectPaperPreset,
  resolvedPaperPreset,
}: {
  onProjectDocumentChange?: (document: NepalProjectDocument) => void;
  page: Page;
  projectDocument: NepalProjectDocument;
  projectPaperPreset: CanvasPaperPreset;
  resolvedPaperPreset: CanvasPaperPreset;
}) {
  const pagePaperPresetId = getPagePaperPresetId(page);

  function changePagePaperPreset(paperPresetId: CanvasPaperPresetId | "inherit") {
    const now = new Date().toISOString();
    const nextLayout = { ...(page.layout ?? {}) };

    if (paperPresetId === "inherit") {
      delete nextLayout.paperPresetId;
    } else {
      nextLayout.paperPresetId = paperPresetId;
    }

    const hasLayout =
      Boolean(nextLayout.paperPresetId) ||
      Boolean(nextLayout.decorations && nextLayout.decorations.length > 0) ||
      Boolean(nextLayout.textNodes && nextLayout.textNodes.length > 0);
    const nextPage: Page = {
      ...page,
      layout: hasLayout ? nextLayout : undefined,
      updatedAt: now,
    };

    onProjectDocumentChange?.({
      ...projectDocument,
      pages: projectDocument.pages.map((candidate) =>
        candidate.id === page.id ? nextPage : candidate
      ),
      updatedAt: now,
    });
  }

  return (
    <section className="flex h-full min-h-0 flex-col bg-card">
      <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
        <p className="m-0 text-xs font-medium text-muted-foreground">页面纸张</p>
        <h4 className="m-0 text-base font-semibold tracking-normal">
          {resolvedPaperPreset.label}
        </h4>
      </header>
      <div className="grid gap-3 overflow-y-auto px-5 py-4">
        <PaperOptionButton
          description={`跟随全书默认：${projectPaperPreset.label}`}
          isSelected={pagePaperPresetId === "inherit"}
          label="继承全书默认"
          swatch={projectPaperPreset.swatch}
          onClick={() => changePagePaperPreset("inherit")}
        />
        {canvasPaperPresets.map((preset) => (
          <PaperOptionButton
            key={preset.id}
            description={preset.description}
            isSelected={pagePaperPresetId === preset.id}
            label={preset.label}
            swatch={preset.swatch}
            onClick={() => changePagePaperPreset(preset.id)}
          />
        ))}
      </div>
    </section>
  );
}

function PaperOptionButton({
  description,
  isSelected,
  label,
  swatch,
  onClick,
}: {
  description: string;
  isSelected: boolean;
  label: string;
  swatch: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={isSelected}
      className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md border px-3 py-3 text-left transition-colors ${
        isSelected
          ? "border-primary/35 bg-primary/5"
          : "border-border bg-background/75 hover:bg-muted/40"
      }`}
      type="button"
      onClick={onClick}
    >
      <span
        aria-hidden="true"
        className="size-8 rounded border border-border shadow-sm"
        style={{ backgroundColor: swatch }}
      />
      <span className="grid min-w-0 gap-0.5">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
          {description}
        </span>
      </span>
      {isSelected ? (
        <Check className="size-4 text-primary" aria-hidden="true" />
      ) : (
        <span className="size-4" aria-hidden="true" />
      )}
    </button>
  );
}
