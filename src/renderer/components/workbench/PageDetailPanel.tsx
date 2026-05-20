import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  Check,
  Eye,
  FileText,
  Images,
  Music2,
  PenLine,
  Wallpaper,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { PageDoodleEditor } from "@/components/doodles/PageDoodleEditor";
import {
  MechanismPreview,
  type PageCanvasMode,
} from "@/components/mechanisms/MechanismPreview";
import {
  canvasPaperPresets,
  getCanvasPaperPreset,
  getPagePaperPresetId,
  resolveCanvasPaperPreset,
  type CanvasPaperPreset,
} from "@/components/mechanisms/canvas-paper";
import {
  updateEmotionStaticVariantForPage,
  type CanvasNodeRef,
} from "@/components/mechanisms/page-layout";
import {
  getPianoSong,
  pianoSongs,
  updatePianoSongForPage,
} from "@/components/mechanisms/piano-songs";
import { PageTextEditor } from "@/components/workbench/PageTextEditor";
import { EmptyLine } from "@/components/workbench/workbench-primitives";
import {
  fieldText,
  findAsset,
  pageStatusLabels,
} from "@/components/workbench/workbench-metrics";
import {
  emotionStaticVariants,
  getEmotionStaticVariant,
  resolveEmotionStaticVariantId,
} from "@shared/mechanisms/emotion-static";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  CanvasPaperPresetId,
  NepalProjectDocument,
  Page,
  PageTextBinding,
  PageValidation,
} from "@shared/types";

type PageDetailViewMode = "edit" | "preview";
type PageEditorSection = "doodle" | "mechanism" | "paper" | "text";

export function PageDetailPanel({
  onProjectDocumentChange,
  page,
  pageValidation,
  projectDocument,
}: {
  onProjectDocumentChange?: (document: NepalProjectDocument) => void;
  page: Page | null;
  pageValidation?: PageValidation;
  projectDocument: NepalProjectDocument | null;
}) {
  const assets = projectDocument?.assets ?? [];
  const template = page ? getMechanismTemplate(page.mechanism.templateId) : undefined;
  const missingSlotsForPage = pageValidation?.missingSlots.length ?? 0;
  const pageAssets = page ? page.assetIds.map((assetId) => findAsset(assets, assetId)) : [];
  const [viewMode, setViewMode] = useState<PageDetailViewMode>("preview");
  const [activeEditor, setActiveEditor] = useState<PageEditorSection | null>(null);
  const [requestedDoodleId, setRequestedDoodleId] = useState("");
  const [requestedTextBinding, setRequestedTextBinding] =
    useState<PageTextBinding | null>(null);
  const [selectedCanvasNode, setSelectedCanvasNode] =
    useState<CanvasNodeRef | null>(null);
  const paperPreset = resolveCanvasPaperPreset(page, projectDocument);
  const projectPaperPreset = getCanvasPaperPreset(projectDocument?.theme?.paperPresetId);
  const activeEditorTitle = getPageEditorTitle(activeEditor, page);
  const hasMechanismSettings = page
    ? page.mechanism.templateId === "piano" ||
      page.mechanism.templateId === "emotion-static"
    : false;
  const pageStatus = pageValidation?.computedStatus ?? "draft";

  useEffect(() => {
    setActiveEditor(null);
    setRequestedDoodleId("");
    setRequestedTextBinding(null);
    setSelectedCanvasNode(null);
    setViewMode("preview");
  }, [page?.id]);

  const handleSelectCanvasNode = useCallback((node: CanvasNodeRef | null) => {
    setSelectedCanvasNode(node);
  }, []);

  if (!page) {
    return (
      <section className="rounded-lg border border-border bg-card p-5">
        <EmptyLine text="还没有可编排的页面。素材够用后，先生成页面草稿。" />
      </section>
    );
  }

  function writePage(nextPage: Page) {
    if (!projectDocument || !onProjectDocumentChange) {
      return;
    }

    onProjectDocumentChange({
      ...projectDocument,
      pages: projectDocument.pages.map((candidate) =>
        candidate.id === nextPage.id ? nextPage : candidate
      ),
      updatedAt: new Date().toISOString(),
    });
  }

  function openDoodleEditor(doodleId?: string) {
    setViewMode("edit");
    setActiveEditor("doodle");
    setRequestedDoodleId(doodleId ?? "");
  }

  function openTextEditor(binding?: PageTextBinding) {
    setViewMode("edit");
    setActiveEditor("text");
    setRequestedTextBinding(binding ?? null);
  }

  function openPaperEditor() {
    setViewMode("edit");
    setActiveEditor("paper");
  }

  function openMechanismEditor() {
    setViewMode("edit");
    setActiveEditor("mechanism");
  }

  function handleEditorOpenChange(open: boolean) {
    if (!open) {
      setActiveEditor(null);
    }
  }

  function deleteDoodle(doodleId: string) {
    if (!page) {
      return;
    }

    writePage({
      ...page,
      doodles: (page.doodles ?? []).filter((doodle) => doodle.id !== doodleId),
      updatedAt: new Date().toISOString(),
    });
  }

  const canEditCanvas = Boolean(projectDocument && onProjectDocumentChange);
  const canvasMode: PageCanvasMode =
    viewMode === "preview" ? "preview" : "edit";
  const hasSideEditorOpen = Boolean(activeEditor);

  return (
    <section className="min-h-0 rounded-lg border border-border bg-card p-4">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div className="grid min-w-0 flex-1 gap-1">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3 className="m-0 min-w-0 truncate text-base font-semibold tracking-normal">
              {page.order + 1}. {fieldText(page.title) || "未命名页面"}
            </h3>
            <Badge variant={pageStatus === "preview-ready" ? "default" : "secondary"}>
              {pageStatusLabels[pageStatus]}
            </Badge>
            {canEditCanvas && viewMode === "edit" ? (
              <PageEditDock
                activeEditor={activeEditor}
                mechanismSettingsIcon={
                  page.mechanism.templateId === "piano" ? (
                    <Music2 className="size-3.5" aria-hidden="true" />
                  ) : (
                    <Images className="size-3.5" aria-hidden="true" />
                  )
                }
                paperPreset={paperPreset}
                selectedCanvasNode={selectedCanvasNode}
                showMechanismSettings={hasMechanismSettings}
                onOpenDoodle={openDoodleEditor}
                onOpenMechanism={openMechanismEditor}
                onOpenPaper={openPaperEditor}
                onOpenText={openTextEditor}
              />
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="shrink-0 text-xs text-muted-foreground">
              {template?.name ?? page.mechanism.templateId} · {pageAssets.length} 素材
            </span>
            {missingSlotsForPage > 0 ? (
              <span className="shrink-0 text-xs text-destructive">
                缺 {missingSlotsForPage} 槽位
              </span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <div className="flex items-center gap-0.5 rounded-md border border-border bg-muted/60 p-0.5">
            <Button
              aria-pressed={viewMode === "preview"}
              size="sm"
              type="button"
              variant={viewMode === "preview" ? "secondary" : "ghost"}
              onClick={() => setViewMode("preview")}
            >
              <Eye className="size-3" aria-hidden="true" />
              预览
            </Button>
            <Button
              aria-pressed={viewMode === "edit"}
              disabled={!canEditCanvas}
              size="sm"
              type="button"
              variant={viewMode === "edit" ? "secondary" : "ghost"}
              onClick={() => setViewMode("edit")}
            >
              <PenLine className="size-3" aria-hidden="true" />
              编辑
            </Button>
          </div>
        </div>
      </header>

      <div className="relative mt-4">
        <MechanismPreview
          assets={assets}
          canvasMode={canvasMode}
          canvasOuterClassName={
            hasSideEditorOpen ? "justify-start transition-all" : undefined
          }
          page={page}
          paperPreset={paperPreset}
          onDeleteDoodle={deleteDoodle}
          onEditDoodle={openDoodleEditor}
          onEditText={openTextEditor}
          onPageChange={canEditCanvas ? writePage : undefined}
          onSelectCanvasNode={handleSelectCanvasNode}
        />
      </div>

      {projectDocument ? (
        <Sheet
          modal={false}
          open={Boolean(activeEditor)}
          onOpenChange={handleEditorOpenChange}
        >
          <SheetContent
            className="w-[650px] max-w-[calc(100vw-48px)] gap-0 border-border bg-card p-0 data-[side=right]:w-[650px] data-[side=right]:max-w-[calc(100vw-48px)] sm:max-w-[calc(100vw-48px)]"
            side="right"
            showOverlay={false}
            style={{
              maxWidth: "none",
              width: "min(650px, calc(100vw - 48px))",
            }}
            onEscapeKeyDown={(event) => event.preventDefault()}
            onInteractOutside={(event) => event.preventDefault()}
          >
            <SheetHeader className="sr-only">
              <SheetTitle>{activeEditorTitle}</SheetTitle>
              <SheetDescription>编辑当前书页的内容、纸张和机关设置。</SheetDescription>
            </SheetHeader>
            {activeEditor === "text" ? (
              <PageTextEditor
                preferredBinding={requestedTextBinding}
                onProjectDocumentChange={onProjectDocumentChange}
                page={page}
                projectDocument={projectDocument}
              />
            ) : null}
            {activeEditor === "doodle" ? (
              <PageDoodleEditor
                preferredDoodleId={requestedDoodleId}
                onProjectDocumentChange={onProjectDocumentChange}
                page={page}
                projectDocument={projectDocument}
              />
            ) : null}
            {activeEditor === "paper" ? (
              <PagePaperEditor
                page={page}
                projectDocument={projectDocument}
                projectPaperPreset={projectPaperPreset}
                resolvedPaperPreset={paperPreset}
                onProjectDocumentChange={onProjectDocumentChange}
              />
            ) : null}
            {activeEditor === "mechanism" ? (
              <PageMechanismSettings
                page={page}
                onPageChange={writePage}
              />
            ) : null}
          </SheetContent>
        </Sheet>
      ) : null}
    </section>
  );
}

function PageEditDock({
  activeEditor,
  mechanismSettingsIcon,
  paperPreset,
  selectedCanvasNode,
  showMechanismSettings,
  onOpenDoodle,
  onOpenMechanism,
  onOpenPaper,
  onOpenText,
}: {
  activeEditor: PageEditorSection | null;
  mechanismSettingsIcon: ReactNode;
  paperPreset: CanvasPaperPreset;
  selectedCanvasNode: CanvasNodeRef | null;
  showMechanismSettings: boolean;
  onOpenDoodle: () => void;
  onOpenMechanism: () => void;
  onOpenPaper: () => void;
  onOpenText: () => void;
}) {
  const selectedLabel =
    selectedCanvasNode?.type === "text"
      ? "文字已选中"
      : selectedCanvasNode?.type === "doodle"
        ? "涂鸦已选中"
        : "";

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <div className="flex items-center gap-1 rounded-lg border border-border bg-card/95 p-1 shadow-sm">
        <DockButton
          active={activeEditor === "text"}
          icon={<FileText className="size-3.5" aria-hidden="true" />}
          label="文字"
          onClick={onOpenText}
        />
        <DockButton
          active={activeEditor === "doodle"}
          icon={<PenLine className="size-3.5" aria-hidden="true" />}
          label="涂鸦"
          onClick={onOpenDoodle}
        />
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

function PagePaperEditor({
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

function PageMechanismSettings({
  onPageChange,
  page,
}: {
  onPageChange: (page: Page) => void;
  page: Page;
}) {
  if (page.mechanism.templateId === "emotion-static") {
    const selectedVariantId = resolveEmotionStaticVariantId(page.mechanism.settings);
    const selectedVariant = getEmotionStaticVariant(selectedVariantId);

    return (
      <section className="flex h-full min-h-0 flex-col bg-card">
        <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
          <p className="m-0 text-xs font-medium text-muted-foreground">
            情绪静态页
          </p>
          <h4 className="m-0 text-base font-semibold tracking-normal">
            {selectedVariant.label}
          </h4>
        </header>
        <div className="grid gap-2 overflow-y-auto px-5 py-4">
          {emotionStaticVariants.map((variant) => {
            const isSelected = variant.id === selectedVariantId;

            return (
              <button
                key={variant.id}
                aria-pressed={isSelected}
                className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md border px-3 py-3 text-left transition-colors ${
                  isSelected
                    ? "border-primary/35 bg-primary/5"
                    : "border-border bg-background/75 hover:bg-muted/40"
                }`}
                type="button"
                onClick={() => {
                  if (isSelected) {
                    return;
                  }

                  onPageChange(
                    updateEmotionStaticVariantForPage(
                      page,
                      variant.id,
                      new Date().toISOString()
                    )
                  );
                }}
              >
                <span
                  aria-hidden="true"
                  className="size-8 rounded border border-border shadow-sm"
                  style={{ backgroundColor: variant.swatch }}
                />
                <span className="grid min-w-0 gap-0.5">
                  <span className="text-sm font-medium text-foreground">
                    {variant.label}
                  </span>
                  <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                    {variant.description}
                  </span>
                </span>
                {isSelected ? (
                  <Check className="size-4 text-primary" aria-hidden="true" />
                ) : (
                  <span className="size-4" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  if (page.mechanism.templateId !== "piano") {
    return (
      <section className="grid h-full place-items-center bg-card p-8 text-center text-xs text-muted-foreground">
        这一页没有额外机关设置。
      </section>
    );
  }

  const selectedSong = getPianoSong(page.mechanism.settings?.songId);

  return (
    <section className="flex h-full min-h-0 flex-col bg-card">
      <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
        <p className="m-0 text-xs font-medium text-muted-foreground">钢琴机关</p>
        <h4 className="m-0 text-base font-semibold tracking-normal">
          {selectedSong.title}
        </h4>
      </header>
      <div className="grid gap-2 overflow-y-auto px-5 py-4">
        {pianoSongs.map((song) => {
          const isSelected = song.id === selectedSong.id;

          return (
            <button
              key={song.id}
              aria-pressed={isSelected}
              className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md border px-3 py-3 text-left transition-colors ${
                isSelected
                  ? "border-primary/35 bg-primary/5"
                  : "border-border bg-background/75 hover:bg-muted/40"
              }`}
              type="button"
              onClick={() => {
                if (!isSelected) {
                  onPageChange(updatePianoSongForPage(page, song.id));
                }
              }}
            >
              <span
                aria-hidden="true"
                className="size-8 rounded-full border border-border shadow-sm"
                style={{ backgroundColor: song.activeColor }}
              />
              <span className="grid min-w-0 gap-0.5">
                <span className="text-sm font-medium text-foreground">
                  {song.title}
                </span>
                <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                  {song.mood}
                </span>
              </span>
              {isSelected ? (
                <Check className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <span className="size-4" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function getPageEditorTitle(
  activeEditor: PageEditorSection | null,
  page: Page | null
) {
  if (activeEditor === "text") {
    return "页面文字编辑";
  }

  if (activeEditor === "doodle") {
    return "页面手写涂鸦";
  }

  if (activeEditor === "paper") {
    return "页面纸张";
  }

  if (activeEditor === "mechanism" && page?.mechanism.templateId === "piano") {
    return "钢琴机关设置";
  }

  if (
    activeEditor === "mechanism" &&
    page?.mechanism.templateId === "emotion-static"
  ) {
    return "情绪静态页设置";
  }

  return "书页编辑";
}
