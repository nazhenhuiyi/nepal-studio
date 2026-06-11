import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useWorkbenchDocumentWriter } from "@/app/WorkbenchContext";
import {
  Eye,
  Images,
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
import { MechanismPreview } from "@/components/mechanisms/preview/MechanismPreview";
import type { PageCanvasMode } from "@/components/mechanisms/registry/mechanism-renderer-types";
import {
  getCanvasPaperPreset,
  resolveCanvasPaperPreset,
} from "@/components/mechanisms/canvas/canvas-paper";
import type { CanvasNodeRef } from "@/components/mechanisms/canvas/canvas-node-placement";
import type { ActiveTapeTool } from "@/components/decorations/decoration-edit";
import { PageDecorationToolContext } from "@/components/decorations/page-decoration-tool-context";
import { deletePageDecoration } from "@/components/mechanisms/canvas/page-decoration-layout";
import {
  PageEditDock,
  type PageEditorSection,
} from "@/components/workbench/PageEditDock";
import {
  contentGroupIdForDecorationAnchor,
  contentGroupIdForSlot,
  contentGroupsForTemplate,
  PageContentEditor,
} from "@/components/workbench/PageContentEditor";
import { PageMechanismSettings } from "@/components/workbench/PageMechanismSettings";
import { PagePaperEditor } from "@/components/workbench/PagePaperEditor";
import { describeSemanticWarnings } from "@/components/workbench/semantic-warning-copy";
import { EmptyLine } from "@/components/workbench/workbench-primitives";
import {
  fieldText,
  pageStatusLabels,
} from "@/components/workbench/workbench-metrics";
import { collectPageAssetRefs } from "@shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  NepalProjectDocument,
  Page,
  PageTextAnchor,
  PageTextBinding,
  PageValidation,
} from "@shared/types";
import { persistedPageDecorationAnchor } from "@shared/page-decoration-anchor";
import {
  isSameDecorationAnchor,
  resolveDecorationAnchor,
} from "@/components/decorations/decoration-anchors";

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
  const {
    requestProjectAssetGeneration,
    writePage,
  } = useWorkbenchDocumentWriter();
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
  const [requestedContentGroupId, setRequestedContentGroupId] = useState("");
  const [requestedDecorationId, setRequestedDecorationId] = useState("");
  const [requestedSlotId, setRequestedSlotId] = useState("");
  const [selectedCanvasNode, setSelectedCanvasNode] =
    useState<CanvasNodeRef | null>(null);
  const [activeTapeTool, setActiveTapeTool] =
    useState<ActiveTapeTool | null>(null);
  const paperPreset = resolveCanvasPaperPreset(page, projectDocument);
  const projectPaperPreset = getCanvasPaperPreset(projectDocument?.theme?.paperPresetId);
  const activeEditorTitle = getPageEditorTitle(activeEditor);
  const hasMechanismSettings = page
    ? (template?.variants.length ?? 0) > 1
    : false;
  const hasContentEditor = Boolean(
    template && (template.contentSlots.length > 0 || template.contentGroups?.length)
  );
  const pageStatus = pageValidation?.computedStatus ?? "draft";
  const editorSheetWidth =
    activeEditor === "content"
      ? "min(720px, calc(100vw - 72px))"
      : "min(650px, calc(100vw - 48px))";

  useEffect(() => {
    setActiveEditor(null);
    setRequestedContentGroupId("");
    setRequestedDecorationId("");
    setRequestedSlotId("");
    setSelectedCanvasNode(null);
    setActiveTapeTool(null);
    setViewMode("preview");
  }, [page?.id]);

  const handleSelectCanvasNode = useCallback((node: CanvasNodeRef | null) => {
    setSelectedCanvasNode(node);
  }, []);
  const startTapeTool = useCallback((tool: ActiveTapeTool) => {
    setViewMode("edit");
    setActiveTapeTool(tool);
  }, []);
  const stopTapeTool = useCallback(() => {
    setActiveTapeTool(null);
  }, []);
  const decorationToolContextValue = useMemo(
    () => ({
      activeTapeTool,
      startTapeTool,
      stopTapeTool,
    }),
    [activeTapeTool, startTapeTool, stopTapeTool]
  );

  useEffect(() => {
    if (viewMode !== "edit" && activeTapeTool) {
      setActiveTapeTool(null);
    }
  }, [activeTapeTool, viewMode]);

  if (!page) {
    return (
      <section className="rounded-lg border border-border bg-card p-5">
        <EmptyLine text="还没有可编排的页面。素材够用后，先生成页面草稿。" />
      </section>
    );
  }

  function openContentEditor({
    decorationId,
    groupId,
    slotId,
  }: {
    decorationId?: string;
    groupId?: string;
    slotId?: string;
  } = {}) {
    setViewMode("edit");
    setActiveEditor("content");
    setRequestedContentGroupId(groupId ?? "");
    setRequestedDecorationId(decorationId ?? "");
    setRequestedSlotId(slotId ?? "");
  }

  function openDecorationEditor(decorationId?: string) {
    if (!page) {
      return;
    }

    openContentEditor({
      decorationId,
      groupId: decorationId
        ? contentGroupIdForDecorationId(page, decorationId)
        : undefined,
    });
  }

  function openTextEditor(binding?: PageTextBinding, anchor?: PageTextAnchor) {
    const persistedAnchor = persistedPageDecorationAnchor(anchor);

    openContentEditor({
      groupId: binding
        ? contentGroupIdForTextBinding(template, binding, persistedAnchor)
        : undefined,
      slotId:
        binding?.type === "mechanismSlot" ||
        binding?.type === "mechanismCollectionField"
          ? binding.slotId
          : undefined,
    });
  }

  function openPaperEditor() {
    setViewMode("edit");
    setActiveEditor("paper");
    setActiveTapeTool(null);
  }

  function openMechanismEditor() {
    setViewMode("edit");
    setActiveEditor("mechanism");
    setActiveTapeTool(null);
  }

  function openSlotEditor(slotId?: string) {
    openContentEditor({
      groupId: slotId
        ? contentGroupIdForSlot(contentGroupsForTemplate(template), slotId)
        : undefined,
      slotId,
    });
  }

  function contentGroupIdForDecorationId(
    currentPage: Page,
    decorationId: string
  ) {
    const decoration = currentPage.layout?.decorations?.find(
      (candidate) => candidate.id === decorationId
    );

    if (!decoration) {
      return undefined;
    }

    return contentGroupIdForDecorationAnchor(
      contentGroupsForTemplate(template),
      isSameDecorationAnchor,
      resolveDecorationAnchor(currentPage, decoration)
    );
  }

  function handleEditorOpenChange(open: boolean) {
    if (!open) {
      setActiveEditor(null);
      setActiveTapeTool(null);
    }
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
    <PageDecorationToolContext.Provider value={decorationToolContextValue}>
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
                mechanismSettingsIcon={<Images className="size-3.5" aria-hidden="true" />}
                paperPreset={paperPreset}
                selectedCanvasNode={selectedCanvasNode}
                showMechanismSettings={hasMechanismSettings}
                showContentEditor={hasContentEditor}
                onOpenContent={() => openContentEditor()}
                onOpenMechanism={openMechanismEditor}
                onOpenPaper={openPaperEditor}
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
          assets={assets}
          canvasMode={canvasMode}
          canvasOuterClassName={
            hasSideEditorOpen ? "justify-start transition-all" : undefined
          }
          page={page}
          paperPreset={paperPreset}
          projectRootPath={projectRootPath}
          selectedCanvasNode={selectedCanvasNode}
          onDeleteDecoration={deleteDecoration}
          onEditDecoration={openDecorationEditor}
          onEditSlot={openSlotEditor}
          onEditText={openTextEditor}
          onPageChange={canEditCanvas ? writePage : undefined}
          onSelectCanvasNode={handleSelectCanvasNode}
          onTapeToolCommit={(decorationId) => {
            stopTapeTool();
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
            className="max-w-[calc(100vw-48px)] gap-0 border-border bg-card p-0 data-[side=right]:max-w-[calc(100vw-48px)] sm:max-w-[calc(100vw-48px)]"
            side="right"
            showOverlay={false}
            style={{
              maxWidth: "none",
              width: editorSheetWidth,
            }}
            onEscapeKeyDown={(event) => event.preventDefault()}
            onInteractOutside={(event) => event.preventDefault()}
          >
            <SheetHeader className="sr-only">
              <SheetTitle>{activeEditorTitle}</SheetTitle>
              <SheetDescription>编辑当前书页的内容、纸张和机关设置。</SheetDescription>
            </SheetHeader>
            {activeEditor === "content" ? (
              <PageContentEditor
                onGenerateAsset={requestProjectAssetGeneration}
                onPageChange={writePage}
                page={page}
                preferredDecorationId={requestedDecorationId}
                preferredGroupId={requestedContentGroupId}
                preferredSlotId={requestedSlotId}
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
    </PageDecorationToolContext.Provider>
  );
}

function getPageEditorTitle(activeEditor: PageEditorSection | null) {
  if (activeEditor === "content") {
    return "页面内容";
  }

  if (activeEditor === "paper") {
    return "页面纸张";
  }

  if (activeEditor === "mechanism") {
    return "机关设置";
  }

  return "书页编辑";
}

function contentGroupIdForTextBinding(
  template: ReturnType<typeof getMechanismTemplate>,
  binding: PageTextBinding,
  anchor?: PageTextAnchor
) {
  if (
    binding.type === "mechanismSlot" ||
    binding.type === "mechanismCollectionField"
  ) {
    return contentGroupIdForSlot(
      contentGroupsForTemplate(template),
      binding.slotId
    );
  }

  if (anchor) {
    return contentGroupIdForDecorationAnchor(
      contentGroupsForTemplate(template),
      isSameDecorationAnchor,
      anchor
    );
  }

  return undefined;
}
