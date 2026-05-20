import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CircleDashed,
  Eye,
  FileText,
  Images,
  Music2,
  MessageSquareQuote,
  PenLine,
  ShieldCheck,
  Target,
  UserRound,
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
import { PageTextEditor } from "@/components/workbench/PageTextEditor";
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
import {
  emotionStaticVariants,
  getEmotionStaticVariant,
  resolveEmotionStaticVariantId,
} from "@shared/mechanisms/emotion-static";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import {
  projectValidationByPageId,
  validateProjectDocument,
} from "@shared/validation/project-document";
import type {
  Asset,
  AssetType,
  AssetUse,
  BookTone,
  CanvasPaperPresetId,
  CurrentProjectContext,
  Field,
  NepalProjectDocument,
  Page,
  PageStatus,
  PageTextBinding,
  WorkspaceTab,
} from "@shared/types";
import type { PageValidation, ProjectValidation } from "@shared/types";

type PreviewPanelProps = {
  activeTab: WorkspaceTab;
  projectContext: CurrentProjectContext | null;
  projectDocument: NepalProjectDocument | null;
  onSelectPage?: (pageId: string | undefined) => void;
  onProjectDocumentChange?: (document: NepalProjectDocument) => void;
  selectedPageId?: string;
};

type ReadinessItem = {
  label: string;
  detail: string;
  prompt: string;
  ready: boolean;
};

type PageDetailViewMode = "edit" | "preview";
type PageEditorSection = "doodle" | "mechanism" | "paper" | "text";

const assetTypeLabels: Record<AssetType, string> = {
  photo: "照片",
  chat: "聊天",
  ticket: "票据",
  text: "文字",
  place: "地点",
  "voice-note": "语音",
  decoration: "装饰",
  other: "其他",
};

const assetUseLabels: Record<AssetUse, string> = {
  cover: "封面",
  pocket: "口袋",
  flip: "翻翻页",
  accordion: "风琴页",
  envelope: "信封页",
  ending: "结尾",
  decoration: "装饰",
};

const pageStatusLabels: Record<PageStatus, string> = {
  draft: "草稿",
  "missing-assets": "缺素材",
  "needs-confirmation": "待确认",
  "preview-ready": "可预览",
};

const toneLabels: Record<BookTone, string> = {
  quiet: "安静",
  warm: "温暖",
  playful: "轻快",
  ritual: "仪式感",
  private: "私密",
};

const memoryAssetTypes = new Set<AssetType>([
  "photo",
  "chat",
  "ticket",
  "text",
  "place",
  "voice-note",
]);

export function PreviewPanel({
  activeTab,
  onProjectDocumentChange,
  onSelectPage,
  projectContext,
  projectDocument,
  selectedPageId,
}: PreviewPanelProps) {
  const assets = projectDocument?.assets ?? [];
  const pages = projectDocument?.pages ?? [];
  const readinessItems = getReadinessItems(projectDocument, projectContext);
  const readyCount = readinessItems.filter((item) => item.ready).length;
  const firstGap = readinessItems.find((item) => !item.ready) ?? null;
  const validation = useMemo(
    () =>
      projectDocument
        ? validateProjectDocument(
            projectContext?.projectId ?? projectDocument.project?.id ?? "local",
            projectDocument
          )
        : null,
    [projectContext?.projectId, projectDocument]
  );

  return (
    <section className="min-h-0 overflow-hidden bg-background p-6">
      <div className="grid h-full min-h-0">
        <section className="min-h-0 overflow-y-auto">
          <div className="grid w-full gap-4">
            {activeTab === "Memory" ? (
              <MemoryWorkspace
                firstGap={firstGap}
                projectContext={projectContext}
                projectDocument={projectDocument}
                readyCount={readyCount}
                readinessItems={readinessItems}
                validation={validation}
              />
            ) : null}

            {activeTab === "Assets" ? (
              <AssetsWorkspace
                assets={assets}
                projectDocument={projectDocument}
                readinessItems={readinessItems}
                validation={validation}
              />
            ) : null}

            {activeTab === "Arrangement" ? (
              <ArrangementWorkspace
                onSelectPage={onSelectPage}
                onProjectDocumentChange={onProjectDocumentChange}
                pages={pages}
                projectDocument={projectDocument}
                readinessItems={readinessItems}
                selectedPageId={selectedPageId}
                validation={validation}
              />
            ) : null}
          </div>
        </section>
      </div>
    </section>
  );
}

function MemoryWorkspace({
  firstGap,
  projectContext,
  projectDocument,
  readyCount,
  readinessItems,
  validation,
}: {
  firstGap: ReadinessItem | null;
  projectContext: CurrentProjectContext | null;
  projectDocument: NepalProjectDocument | null;
  readyCount: number;
  readinessItems: ReadinessItem[];
  validation: ProjectValidation | null;
}) {
  return (
    <>
      <NextStepPanel
        firstGap={firstGap}
        readyCount={readyCount}
        totalCount={readinessItems.length}
      />

      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-4">
        <BriefPanel
          projectContext={projectContext}
          projectDocument={projectDocument}
        />
        <ReadinessPanel
          items={readinessItems}
          projectDocument={projectDocument}
          validation={validation}
        />
      </div>
    </>
  );
}

function AssetsWorkspace({
  assets,
  projectDocument,
  readinessItems,
  validation,
}: {
  assets: Asset[];
  projectDocument: NepalProjectDocument | null;
  readinessItems: ReadinessItem[];
  validation: ProjectValidation | null;
}) {
  const assetGap = readinessItems.find((item) =>
    ["真实素材", "记忆片段", "可藏起来的话"].includes(item.label) && !item.ready
  );

  return (
    <>
      <SimpleActionPanel
        icon={<Images className="size-3.5" aria-hidden="true" />}
        eyebrow="素材下一步"
        title={assetGap ? `补充：${assetGap.label}` : "素材已经够进入编排"}
        body={
          assetGap
            ? assetGap.detail
            : "现在可以重点检查来源、标签和建议用途是否符合真实记忆。"
        }
        prompt={
          assetGap
            ? assetGap.prompt
            : "确认哪些素材来自用户，哪些只是 AI 的整理或装饰建议。"
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-4">
        <AssetEvidencePanel assets={assets} />
        <AssetSummaryPanel
          assets={assets}
          projectDocument={projectDocument}
          validation={validation}
        />
      </div>
    </>
  );
}

function ArrangementWorkspace({
  onProjectDocumentChange,
  onSelectPage,
  pages,
  projectDocument,
  readinessItems,
  selectedPageId,
  validation,
}: {
  onProjectDocumentChange?: (document: NepalProjectDocument) => void;
  onSelectPage?: (pageId: string | undefined) => void;
  pages: Page[];
  projectDocument: NepalProjectDocument | null;
  readinessItems: ReadinessItem[];
  selectedPageId?: string;
  validation: ProjectValidation | null;
}) {
  const orderedPages = useMemo(
    () => [...pages].sort((a, b) => a.order - b.order),
    [pages]
  );
  const validationByPageId = useMemo(
    () =>
      validation
        ? projectValidationByPageId(validation)
        : new Map<string, PageValidation>(),
    [validation]
  );
  const defaultSelectedPageId =
    orderedPages.find(
      (page) =>
        validationByPageId.get(page.id)?.computedStatus !== "preview-ready"
    )?.id ??
    orderedPages[0]?.id ??
    null;
  const pageGap = readinessItems.find((item) => item.label === "页面草稿" && !item.ready);
  const selectedPage =
    orderedPages.find((page) => page.id === selectedPageId) ??
    orderedPages.find((page) => page.id === defaultSelectedPageId) ??
    null;

  useEffect(() => {
    if (orderedPages.length === 0) {
      onSelectPage?.(undefined);
      return;
    }

    if (selectedPage?.id && selectedPage.id !== selectedPageId) {
      onSelectPage?.(selectedPage.id);
    }
  }, [onSelectPage, orderedPages.length, selectedPage?.id, selectedPageId]);

  return (
    <>
      {orderedPages.length === 0 ? (
        <SimpleActionPanel
          icon={<ShieldCheck className="size-3.5" aria-hidden="true" />}
          eyebrow="编排下一步"
          title="先生成页面草稿"
          body={pageGap?.detail ?? "还没有把素材编成页面。"}
          prompt={pageGap?.prompt ?? "素材和记忆够用后，让 Codex 生成 6-8 页编排。"}
        />
      ) : (
        <div className="min-h-[620px]">
          <PageDetailPanel
            onProjectDocumentChange={onProjectDocumentChange}
            page={selectedPage}
            pageValidation={
              selectedPage ? validationByPageId.get(selectedPage.id) : undefined
            }
            projectDocument={projectDocument}
          />
        </div>
      )}
    </>
  );
}

function NextStepPanel({
  firstGap,
  readyCount,
  totalCount,
}: {
  firstGap: ReadinessItem | null;
  readyCount: number;
  totalCount: number;
}) {
  const progressPercent = Math.round((readyCount / totalCount) * 100);

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_220px] items-center gap-6">
        <div className="grid min-w-0 gap-2">
          <p className="m-0 flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Target className="size-3.5" aria-hidden="true" />
            现在最该做
          </p>
          {firstGap ? (
            <>
              <h3 className="m-0 text-lg font-semibold tracking-normal">
                补充：{firstGap.label}
              </h3>
              <p className="m-0 text-sm leading-6 text-muted-foreground">
                {firstGap.detail}
              </p>
              <p className="m-0 text-sm leading-6 text-foreground">
                {firstGap.prompt}
              </p>
            </>
          ) : (
            <>
              <h3 className="m-0 text-lg font-semibold tracking-normal">
                信息已经够用
              </h3>
              <p className="m-0 text-sm leading-6 text-muted-foreground">
                可以让 Codex 把素材组织成 6-8 页的页面配方，再逐页确认真实性和机关槽位。
              </p>
            </>
          )}
        </div>

        <div className="grid gap-2">
          <div className="flex items-end justify-between gap-3">
            <span className="text-xs text-muted-foreground">编排准备</span>
            <span className="text-2xl font-semibold leading-none">
              {progressPercent}%
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="m-0 text-right text-xs text-muted-foreground">
            {readyCount}/{totalCount} 项就绪
          </p>
        </div>
      </div>
    </section>
  );
}

function BriefPanel({
  projectContext,
  projectDocument,
}: {
  projectContext: CurrentProjectContext | null;
  projectDocument: NepalProjectDocument | null;
}) {
  const project = projectDocument?.project;
  const title =
    fieldText(project?.title) || projectContext?.projectTitle || "未命名记忆书";
  const recipient = fieldText(project?.recipient);
  const relationship = fieldText(project?.relationship);
  const occasion = fieldText(project?.occasion);
  const creatorGoal = fieldText(project?.creatorGoal);
  const styleIntent = fieldText(project?.styleIntent);
  const tone = project?.tone.value ? toneLabels[project.tone.value] : "待确认";

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <PanelHeader
        icon={<PenLine className="size-3.5" aria-hidden="true" />}
        title="制作 Brief"
        badge={tone}
      />

      <div className="mt-4 grid gap-4">
        <div className="grid min-w-0 gap-1">
          <h3 className="m-0 truncate text-base font-semibold tracking-normal">
            {title}
          </h3>
          <p className="m-0 line-clamp-2 text-sm leading-6 text-muted-foreground">
            {creatorGoal || occasion || "先确定为什么要做这本书。"}
          </p>
        </div>

        <div className="grid gap-3 border-t border-border pt-4">
          <BriefRow
            icon={<UserRound className="size-3.5" aria-hidden="true" />}
            label="对象"
            value={recipient || "待确认"}
            detail={relationship || "关系还没写清"}
          />
          <BriefRow
            icon={<MessageSquareQuote className="size-3.5" aria-hidden="true" />}
            label="动机"
            value={occasion || "待确认"}
            detail={creatorGoal || "还缺一句创作目标"}
          />
          <BriefRow
            icon={<ShieldCheck className="size-3.5" aria-hidden="true" />}
            label="感觉"
            value={styleIntent || "待确认"}
            detail={`${getTargetPageCount(projectDocument)} 页目标`}
          />
        </div>
      </div>
    </section>
  );
}

function ReadinessPanel({
  items,
  projectDocument,
  validation,
}: {
  items: ReadinessItem[];
  projectDocument: NepalProjectDocument | null;
  validation: ProjectValidation | null;
}) {
  const reviewCount = countReviewFields(projectDocument, validation);
  const missingSlotCount = countValidationItems(validation, "missingSlots");
  const missingAssetCount = countValidationItems(validation, "missingAssets");

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <PanelHeader
        icon={<ShieldCheck className="size-3.5" aria-hidden="true" />}
        title="准备清单"
        badge={`${items.filter((item) => item.ready).length}/${items.length}`}
      />

      <div className="mt-4 grid gap-2">
        {items.slice(0, 8).map((item) => (
          <ReadinessRow key={item.label} item={item} />
        ))}
      </div>

      <div className="mt-4 grid gap-1 border-t border-border pt-4 text-xs text-muted-foreground">
        <StatusLine label="待确认文案" value={reviewCount} />
        <StatusLine label="缺机关槽位" value={missingSlotCount} />
        <StatusLine label="素材引用异常" value={missingAssetCount} />
      </div>
    </section>
  );
}

function SimpleActionPanel({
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

function AssetEvidencePanel({ assets }: { assets: Asset[] }) {
  const memoryAssets = getMemoryEvidenceAssets(assets);
  const topTags = getTopTags(assets);
  const useCounts = getAssetUseCounts(assets);

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <PanelHeader
        icon={<Images className="size-3.5" aria-hidden="true" />}
        title="素材证据"
        badge={`${assets.length} 条`}
      />

      <div className="mt-4 grid min-w-0 content-start gap-3">
        <ColumnTitle
          title="可引用素材"
          meta={`${memoryAssets.length} 条真实线索`}
        />
        {memoryAssets.length > 0 ? (
          <div className="grid divide-y divide-border">
            {memoryAssets.slice(0, 8).map((asset) => (
              <AssetLine key={asset.id} asset={asset} />
            ))}
          </div>
        ) : (
          <EmptyLine text="还没有可引用的真实素材，先收一张照片、一段聊天或一句口述记忆。" />
        )}

        <CompactMeta
          label="标签"
          values={topTags.length > 0 ? topTags : ["等待打标"]}
        />
        <CompactMeta
          label="建议用途"
          values={
            useCounts.length > 0
              ? useCounts.slice(0, 6).map((item) => assetUseLabels[item.label])
              : ["等待建议"]
          }
        />
      </div>
    </section>
  );
}

function AssetSummaryPanel({
  assets,
  projectDocument,
  validation,
}: {
  assets: Asset[];
  projectDocument: NepalProjectDocument | null;
  validation: ProjectValidation | null;
}) {
  const memoryAssets = getMemoryEvidenceAssets(assets);
  const userAssets = assets.filter((asset) => asset.origin === "user").length;
  const reviewCount = countReviewFields(projectDocument, validation);
  const typeCounts = getAssetTypeCounts(assets);

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <PanelHeader
        icon={<ShieldCheck className="size-3.5" aria-hidden="true" />}
        title="素材状态"
        badge={`${memoryAssets.length}/3 线索`}
      />

      <div className="mt-4 grid gap-2 text-sm">
        <StatusLine label="用户来源素材" value={userAssets} />
        <StatusLine label="可引用记忆线索" value={memoryAssets.length} />
        <StatusLine label="待确认文案" value={reviewCount} />
      </div>

      <div className="mt-4 grid gap-2 border-t border-border pt-4">
        <ColumnTitle title="素材类型" meta={`${typeCounts.length} 类`} />
        <div className="grid gap-1 text-xs text-muted-foreground">
          {typeCounts.length > 0 ? (
            typeCounts.slice(0, 6).map((item) => (
              <StatusLine
                key={item.label}
                label={assetTypeLabels[item.label]}
                value={item.value}
              />
            ))
          ) : (
            <span>等待导入</span>
          )}
        </div>
      </div>
    </section>
  );
}

function PageDetailPanel({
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

function PanelHeader({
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

function BriefRow({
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
    <div className="grid min-w-0 grid-cols-[76px_minmax(0,1fr)] gap-3 text-sm">
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        {icon}
        {label}
      </span>
      <span className="grid min-w-0 gap-1">
        <span className="truncate font-medium text-foreground">{value}</span>
        <span className="truncate text-xs text-muted-foreground">{detail}</span>
      </span>
    </div>
  );
}

function ReadinessRow({ item }: { item: ReadinessItem }) {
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

function StatusLine({ label, value }: { label: string; value: number }) {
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

function ColumnTitle({ title, meta }: { title: string; meta: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="m-0 text-sm font-semibold tracking-normal text-foreground">
        {title}
      </h3>
      <span className="text-xs text-muted-foreground">{meta}</span>
    </div>
  );
}

function AssetLine({ asset }: { asset: Asset }) {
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

function CompactMeta({ label, values }: { label: string; values: string[] }) {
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

function EmptyLine({ text }: { text: string }) {
  return (
    <div className="flex items-center gap-2 rounded-md border border-dashed border-border px-3 py-4 text-xs leading-5 text-muted-foreground">
      <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

function getReadinessItems(
  projectDocument: NepalProjectDocument | null,
  projectContext: CurrentProjectContext | null
): ReadinessItem[] {
  const project = projectDocument?.project;
  const assets = projectDocument?.assets ?? [];
  const pages = projectDocument?.pages ?? [];
  const recipient = fieldText(project?.recipient);
  const relationship = fieldText(project?.relationship);
  const occasion = fieldText(project?.occasion);
  const creatorGoal = fieldText(project?.creatorGoal);
  const styleIntent = fieldText(project?.styleIntent);
  const memoryCount = getMemoryEvidenceAssets(assets).length;
  const privateTextCount = countPrivateTextSignals(projectDocument);
  const endingCount = countEndingSignals(projectDocument);
  const title =
    fieldText(project?.title) || projectContext?.projectTitle || "这本记忆书";

  return [
    {
      label: "对象和关系",
      detail:
        recipient && relationship
          ? `${recipient} · ${relationship}`
          : "还不知道这本书具体写给谁，以及你们之间是什么关系。",
      prompt: "可以直接说：这本书做给谁？你们是什么关系？",
      ready: Boolean(recipient && relationship),
    },
    {
      label: "制作动机",
      detail: occasion || creatorGoal || "还缺现在为什么要做这本书。",
      prompt: "补一句：为什么是现在想做这本书？",
      ready: Boolean(occasion || creatorGoal),
    },
    {
      label: "真实素材",
      detail: `${assets.length}/5 条素材，可包含照片、聊天、票据、地点或文字。`,
      prompt: "先给 3-5 个素材，哪怕不完整也可以。",
      ready: assets.length >= 5,
    },
    {
      label: "记忆片段",
      detail: `${memoryCount}/3 条可引用的真实记忆线索。`,
      prompt: "补一段小事：当时发生了什么、谁在场、为什么你记得？",
      ready: memoryCount >= 3,
    },
    {
      label: "可藏起来的话",
      detail:
        privateTextCount > 0
          ? `${privateTextCount} 条适合翻开、信封或隐藏的文字。`
          : "尼泊尔本最好有一句只在翻开后看到的话。",
      prompt: "写一句你希望对方翻开后才看到的话。",
      ready: privateTextCount > 0,
    },
    {
      label: "结尾方向",
      detail:
        endingCount > 0
          ? `${endingCount} 条结尾或祝福线索。`
          : `${title} 还缺最后停留的情绪。`,
      prompt: "如果最后一页只能留一句话，你希望是什么？",
      ready: endingCount > 0,
    },
    {
      label: "视觉语气",
      detail:
        styleIntent || "还缺整体风格，比如校园、夏天、安静、热闹、仪式感。",
      prompt: "描述一下你希望它看起来像什么，不用专业词。",
      ready: Boolean(styleIntent),
    },
    {
      label: "页面草稿",
      detail: pages.length > 0 ? `${pages.length} 页已经生成配方。` : "还没有把素材编成页面。",
      prompt: "前面的信息足够后，就可以让 Codex 生成 6-8 页编排。",
      ready: pages.length > 0,
    },
  ];
}

function getTargetPageCount(projectDocument: NepalProjectDocument | null) {
  return projectDocument?.project?.targetPageCount || 6;
}

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function arrayFieldValues<T extends string>(field?: Field<T[]>) {
  if (!Array.isArray(field?.value)) {
    return [];
  }

  return field.value.filter((value) => value.trim().length > 0);
}

function findAsset(assets: Asset[], assetId: string) {
  return assets.find((asset) => asset.id === assetId);
}

function getMemoryEvidenceAssets(assets: Asset[]) {
  return assets.filter(
    (asset) =>
      asset.origin === "user" &&
      memoryAssetTypes.has(asset.type) &&
      (fieldText(asset.title) ||
        fieldText(asset.description) ||
        fieldText(asset.text) ||
        arrayFieldValues(asset.tags).length > 0)
  );
}

function countPrivateTextSignals(projectDocument: NepalProjectDocument | null) {
  if (!projectDocument) {
    return 0;
  }

  const assetSignals = projectDocument.assets.filter((asset) => {
    const tags = arrayFieldValues(asset.tags).join(" ");
    const uses = arrayFieldValues(asset.suggestedUses);
    const hasPrivateUse = uses.some((use) =>
      ["flip", "envelope"].includes(use)
    );
    const hasPrivateTag = /隐藏|私密|悄悄|心里话|翻开|信封/u.test(tags);

    return asset.type === "text" && (hasPrivateUse || hasPrivateTag);
  }).length;
  const pageSignals = projectDocument.pages.filter((page) =>
    pageTextSlotValues(page).some((text) =>
      /隐藏|私密|悄悄|心里话|翻开|信封/u.test(text)
    )
  ).length;

  return assetSignals + pageSignals;
}

function countEndingSignals(projectDocument: NepalProjectDocument | null) {
  if (!projectDocument) {
    return 0;
  }

  const assetSignals = projectDocument.assets.filter((asset) => {
    const tags = arrayFieldValues(asset.tags).join(" ");
    const uses = arrayFieldValues(asset.suggestedUses);

    return (
      uses.includes("ending") ||
      /结尾|祝福|未来|告别|最后|谢谢/u.test(tags)
    );
  }).length;
  const pageSignals = projectDocument.pages.filter((page) => {
    const text = [
      fieldText(page.title),
      fieldText(page.chapter),
      fieldText(page.story),
      ...pageTextSlotValues(page),
    ].join(" ");

    return /结尾|祝福|未来|最后/u.test(text);
  }).length;

  return assetSignals + pageSignals;
}

function pageTextSlotValues(page: Page) {
  return Object.values(page.mechanism.slots)
    .filter((slot) => slot.type === "text")
    .map((slot) => (slot.type === "text" ? slot.field.value.trim() : ""))
    .filter(Boolean);
}

function countReviewFields(
  projectDocument: NepalProjectDocument | null,
  validation: ProjectValidation | null
) {
  if (!projectDocument) {
    return 0;
  }

  let count = 0;
  const countField = (field?: Field<unknown>) => {
    if (field?.origin === "ai" && !field.confirmedByUser) {
      count += 1;
    }
  };

  if (projectDocument.project) {
    countField(projectDocument.project.recipient);
    countField(projectDocument.project.occasion);
    countField(projectDocument.project.relationship);
    countField(projectDocument.project.creatorGoal);
    countField(projectDocument.project.styleIntent);
  }

  projectDocument.assets.forEach((asset) => {
    countField(asset.title);
    countField(asset.description);
    countField(asset.text);
    countField(asset.dateHint);
  });

  count +=
    validation?.pageResults.reduce(
      (total, result) => total + result.unconfirmedFields.length,
      0
    ) ?? 0;

  return count;
}

function countValidationItems(
  validation: ProjectValidation | null,
  key: "missingAssets" | "missingSlots"
) {
  if (!validation) {
    return 0;
  }

  return validation.pageResults.reduce(
    (count, result) => count + result[key].length,
    0
  );
}

function getTopTags(assets: Asset[]) {
  const counts = new Map<string, number>();

  assets.forEach((asset) => {
    arrayFieldValues(asset.tags).forEach((tag) => {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    });
  });

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag]) => tag);
}

function getAssetUseCounts(assets: Asset[]) {
  return getCountsByKey(assets.flatMap((asset) => arrayFieldValues(asset.suggestedUses)));
}

function getAssetTypeCounts(assets: Asset[]) {
  return getCountsByKey(assets.map((asset) => asset.type));
}

function getCountsByKey<T extends string>(values: T[]) {
  const counts = new Map<T, number>();

  values.forEach((value) => {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  });

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, value]) => ({ label, value }));
}
