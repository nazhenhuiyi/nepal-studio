import {
  useCallback,
  useEffect,
  useState,
} from "react";
import { useWorkbenchDocumentWriter } from "@/app/WorkbenchContext";
import {
  Eye,
  Images,
  Music2,
  PenLine,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { PageDoodleEditor } from "@/components/doodles/PageDoodleEditor";
import type { ActiveTapeTool } from "@/components/decorations/decoration-edit";
import { MechanismPreview } from "@/components/mechanisms/preview/MechanismPreview";
import type { PageCanvasMode } from "@/components/mechanisms/registry/mechanism-renderer-types";
import {
  getCanvasPaperPreset,
  resolveCanvasPaperPreset,
} from "@/components/mechanisms/canvas/canvas-paper";
import { deletePageDecoration } from "@/components/mechanisms/canvas/page-layout";
import type { CanvasNodeRef } from "@/components/mechanisms/canvas/page-layout";
import {
  PageEditDock,
  type PageEditorSection,
} from "@/components/workbench/PageEditDock";
import { PageDecorationEditor } from "@/components/workbench/PageDecorationEditor";
import { PageMechanismSettings } from "@/components/workbench/PageMechanismSettings";
import { PagePaperEditor } from "@/components/workbench/PagePaperEditor";
import { PageSlotEditor } from "@/components/workbench/PageSlotEditor";
import { PageTextEditor } from "@/components/workbench/PageTextEditor";
import { describeSemanticWarnings } from "@/components/workbench/semantic-warning-copy";
import { EmptyLine } from "@/components/workbench/workbench-primitives";
import {
  fieldText,
  pageStatusLabels,
} from "@/components/workbench/workbench-metrics";
import { collectPageAssetRefs } from "@shared/mechanisms/asset-slots";
import { isMechanismAssetSlot } from "@shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  NepalProjectDocument,
  Page,
  PageDecorationAnchor,
  PageTextBinding,
  PageValidation,
} from "@shared/types";

type PageDetailViewMode = "edit" | "preview";

export function PageDetailPanel({
  page,
  pageValidation,
  projectDocument,
  projectRootPath,
}: {
  page: Page | null;
  pageValidation?: PageValidation;
  projectDocument: NepalProjectDocument | null;
  projectRootPath?: string;
}) {
  const { requestProjectAssetVariant, writePage } = useWorkbenchDocumentWriter();
  const assets = projectDocument?.assets ?? [];
  const template = page ? getMechanismTemplate(page.mechanism.templateId) : undefined;
  const missingSlotsForPage = pageValidation?.missingSlots.length ?? 0;
  const semanticWarningMessages = describeSemanticWarnings(
    pageValidation?.semanticWarnings ?? [],
    projectDocument
  );
  const pageAssetCount = page
    ? collectPageAssetRefs(page).filter((ref) => ref.source === "project").length
    : 0;
  const [viewMode, setViewMode] = useState<PageDetailViewMode>("preview");
  const [activeEditor, setActiveEditor] = useState<PageEditorSection | null>(null);
  const [requestedDecorationId, setRequestedDecorationId] = useState("");
  const [requestedDoodleId, setRequestedDoodleId] = useState("");
  const [requestedTextBinding, setRequestedTextBinding] =
    useState<PageTextBinding | null>(null);
  const [requestedSlotId, setRequestedSlotId] = useState("");
  const [highlightDecorationAnchor, setHighlightDecorationAnchor] =
    useState<PageDecorationAnchor | null>(null);
  const [selectedCanvasNode, setSelectedCanvasNode] =
    useState<CanvasNodeRef | null>(null);
  const [activeTapeTool, setActiveTapeTool] =
    useState<ActiveTapeTool | null>(null);
  const paperPreset = resolveCanvasPaperPreset(page, projectDocument);
  const projectPaperPreset = getCanvasPaperPreset(projectDocument?.theme?.paperPresetId);
  const activeEditorTitle = getPageEditorTitle(activeEditor, page);
  const hasMechanismSettings = page
    ? page.mechanism.templateId === "piano" ||
      page.mechanism.templateId === "emotion-static" ||
      (template?.skins.length ?? 0) > 1
    : false;
  const hasPilotSlots = Boolean(
    template?.contentSlots.some(
      (slot) =>
        isMechanismAssetSlot(slot) &&
        slot.acceptedCapabilities?.some((capability) => capability !== "original-photo")
    )
  );
  const pageStatus = pageValidation?.computedStatus ?? "draft";

  useEffect(() => {
    setActiveEditor(null);
    setRequestedDecorationId("");
    setRequestedDoodleId("");
    setHighlightDecorationAnchor(null);
    setRequestedTextBinding(null);
    setRequestedSlotId("");
    setSelectedCanvasNode(null);
    setActiveTapeTool(null);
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

  function openDoodleEditor(doodleId?: string) {
    setViewMode("edit");
    setActiveEditor("doodle");
    setHighlightDecorationAnchor(null);
    setRequestedDoodleId(doodleId ?? "");
  }

  function openDecorationEditor(decorationId?: string) {
    setViewMode("edit");
    setActiveEditor("decoration");
    setRequestedDecorationId(decorationId ?? "");
  }

  function openTextEditor(binding?: PageTextBinding) {
    setViewMode("edit");
    setActiveEditor("text");
    setHighlightDecorationAnchor(null);
    setRequestedTextBinding(binding ?? null);
  }

  function openPaperEditor() {
    setViewMode("edit");
    setActiveEditor("paper");
    setHighlightDecorationAnchor(null);
  }

  function openMechanismEditor() {
    setViewMode("edit");
    setActiveEditor("mechanism");
    setHighlightDecorationAnchor(null);
  }

  function openSlotEditor(slotId?: string) {
    setViewMode("edit");
    setActiveEditor("slot");
    setHighlightDecorationAnchor(null);
    setRequestedSlotId(slotId ?? "");
  }

  function handleEditorOpenChange(open: boolean) {
    if (!open) {
      setActiveEditor(null);
      setHighlightDecorationAnchor(null);
      setActiveTapeTool(null);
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

  function deleteDecoration(decorationId: string) {
    if (!page) {
      return;
    }

    writePage(deletePageDecoration(page, decorationId, new Date().toISOString()));
  }

  const canEditCanvas = Boolean(writePage);
  const canvasMode: PageCanvasMode =
    viewMode === "preview" ? "preview" : "edit";
  const hasSideEditorOpen = Boolean(activeEditor);

  return (
    <section className="grid min-h-0 gap-4">
      <header className="-mx-6 flex flex-wrap items-start justify-between gap-3 border-b border-border px-6 pb-3">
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
                showSlotEditor={hasPilotSlots}
                onOpenDecoration={openDecorationEditor}
                onOpenDoodle={openDoodleEditor}
                onOpenMechanism={openMechanismEditor}
                onOpenPaper={openPaperEditor}
                onOpenSlot={openSlotEditor}
                onOpenText={openTextEditor}
              />
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="shrink-0 text-xs text-muted-foreground">
              {template?.name ?? page.mechanism.templateId} · {pageAssetCount} 素材
            </span>
            {missingSlotsForPage > 0 ? (
              <span className="shrink-0 text-xs text-destructive">
                缺 {missingSlotsForPage} 槽位
              </span>
            ) : null}
            {semanticWarningMessages.length > 0 ? (
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    className="h-5 px-1.5 text-amber-600 hover:text-amber-700"
                    size="xs"
                    type="button"
                    variant="ghost"
                  >
                    警 {semanticWarningMessages.length}
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  className="w-80 gap-2 p-3"
                  side="bottom"
                  sideOffset={6}
                >
                  <div className="grid gap-1">
                    <p className="m-0 text-sm font-medium text-foreground">
                      语义质检
                    </p>
                    <p className="m-0 text-xs leading-5 text-muted-foreground">
                      这些不会阻止预览，但会影响页面文案和机关呈现质量。
                    </p>
                  </div>
                  <div className="grid gap-2">
                    {semanticWarningMessages.map((warning) => (
                      <div
                        className="grid gap-1 rounded-md border border-amber-200/70 bg-amber-50/70 px-2.5 py-2 text-xs dark:border-amber-400/20 dark:bg-amber-400/10"
                        key={warning.code}
                      >
                        <p className="m-0 font-medium text-amber-900 dark:text-amber-100">
                          {warning.title}
                        </p>
                        <p className="m-0 leading-5 text-amber-900/75 dark:text-amber-100/75">
                          {warning.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </PopoverContent>
              </Popover>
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

      <div className="relative">
        <MechanismPreview
          activeTapeTool={activeEditor === "decoration" ? activeTapeTool : null}
          assets={assets}
          canvasMode={canvasMode}
          canvasOuterClassName={
            hasSideEditorOpen ? "justify-start transition-all" : undefined
          }
          highlightDecorationAnchor={
            activeEditor === "decoration" ? highlightDecorationAnchor : null
          }
          page={page}
          paperPreset={paperPreset}
          projectRootPath={projectRootPath}
          onDeleteDoodle={deleteDoodle}
          onDeleteDecoration={deleteDecoration}
          onEditDecoration={openDecorationEditor}
          onEditDoodle={openDoodleEditor}
          onEditSlot={openSlotEditor}
          onEditText={openTextEditor}
          onPageChange={canEditCanvas ? writePage : undefined}
          onSelectCanvasNode={handleSelectCanvasNode}
          onTapeToolCommit={(decorationId) => {
            setRequestedDecorationId(decorationId);
            setSelectedCanvasNode({ type: "decoration", decorationId });
          }}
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
                onPageChange={writePage}
                page={page}
              />
            ) : null}
            {activeEditor === "doodle" ? (
              <PageDoodleEditor
                preferredDoodleId={requestedDoodleId}
                onPageChange={writePage}
                page={page}
              />
            ) : null}
            {activeEditor === "decoration" ? (
              <PageDecorationEditor
                activeTapeTool={activeTapeTool}
                preferredDecorationId={requestedDecorationId}
                onHighlightAnchor={setHighlightDecorationAnchor}
                onGenerateVariant={requestProjectAssetVariant}
                onPageChange={writePage}
                onStartTapeTool={setActiveTapeTool}
                onStopTapeTool={() => setActiveTapeTool(null)}
                page={page}
                projectDocument={projectDocument}
                projectRootPath={projectRootPath}
              />
            ) : null}
            {activeEditor === "paper" ? (
              <PagePaperEditor
                page={page}
                projectPaperPreset={projectPaperPreset}
                resolvedPaperPreset={paperPreset}
                onPageChange={writePage}
              />
            ) : null}
            {activeEditor === "slot" ? (
              <PageSlotEditor
                page={page}
                preferredSlotId={requestedSlotId}
                projectDocument={projectDocument}
                projectRootPath={projectRootPath}
                onGenerateVariant={requestProjectAssetVariant}
                onPageChange={writePage}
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

  if (activeEditor === "decoration") {
    return "页面装饰";
  }

  if (activeEditor === "paper") {
    return "页面纸张";
  }

  if (activeEditor === "slot") {
    return "机关插槽";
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

  if (activeEditor === "mechanism") {
    return "机关设置";
  }

  return "书页编辑";
}
