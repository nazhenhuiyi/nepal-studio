import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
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
  MousePointer2,
  PenLine,
  ShieldCheck,
  Target,
  UserRound,
  Wallpaper,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  Popover,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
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
import { PageTextEditor } from "@/components/workbench/PageTextEditor";
import {
  MechanismPreview,
  type PageCanvasMode,
} from "@/components/mechanisms/MechanismPreview";
import {
  getPianoSong,
  pianoSongs,
  updatePianoSongForPage,
  type PianoSongId,
} from "@/components/mechanisms/piano-songs";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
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
  SlotValue,
  WorkspaceTab,
} from "@shared/types";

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

type PageDetailViewMode = "layout" | "preview" | "text";

type CanvasPaperPreset = {
  id: CanvasPaperPresetId;
  description: string;
  label: string;
  swatch: string;
  variables: Record<string, string>;
};

const canvasPaperPresets: CanvasPaperPreset[] = [
  {
    id: "clean",
    description: "干净浅底，适合照片和文字密集页。",
    label: "纸白",
    swatch: "#f6f2e8",
    variables: {
      "--paper": "oklch(0.99 0.004 88)",
      "--paper-texture-size": "430px 430px",
      "--paper-texture-opacity": "0.26",
      "--paper-edge-shadow": "rgba(86, 61, 29, 0.07)",
      "--paper-wash-top": "rgba(255, 255, 251, 0.92)",
      "--paper-wash-bottom": "rgba(244, 239, 226, 0.5)",
      "--paper-speck-opacity": "0.14",
    },
  },
  {
    id: "warm",
    description: "温暖手账纸感，适合作为默认内页。",
    label: "暖纸",
    swatch: "#efe3c7",
    variables: {
      "--paper": "oklch(0.962 0.02 88)",
      "--paper-texture-size": "360px 360px",
      "--paper-texture-opacity": "0.46",
      "--paper-edge-shadow": "rgba(86, 61, 29, 0.14)",
      "--paper-wash-top": "rgba(255, 250, 236, 0.82)",
      "--paper-wash-bottom": "rgba(232, 215, 185, 0.72)",
      "--paper-speck-opacity": "0.32",
    },
  },
  {
    id: "aged",
    description: "更重的纤维和旧纸色，适合回忆感页面。",
    label: "旧纸",
    swatch: "#d9bf8b",
    variables: {
      "--paper": "oklch(0.84 0.07 80)",
      "--paper-texture-size": "320px 320px",
      "--paper-texture-opacity": "0.68",
      "--paper-edge-shadow": "rgba(86, 55, 22, 0.3)",
      "--paper-wash-top": "rgba(246, 224, 176, 0.72)",
      "--paper-wash-bottom": "rgba(183, 139, 70, 0.4)",
      "--paper-speck-opacity": "0.52",
    },
  },
  {
    id: "plain",
    description: "保留纸色，关闭纤维和颗粒。",
    label: "无纹理",
    swatch: "#f6f2e8",
    variables: {
      "--paper": "oklch(0.985 0.007 88)",
      "--paper-texture-size": "520px auto",
      "--paper-texture-opacity": "0",
      "--paper-edge-shadow": "rgba(86, 61, 29, 0.08)",
      "--paper-wash-top": "rgba(255, 255, 255, 0.65)",
      "--paper-wash-bottom": "rgba(255, 255, 255, 0)",
      "--paper-speck-opacity": "0",
    },
  },
];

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
  timeline: "时间线",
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
              />
            ) : null}

            {activeTab === "Assets" ? (
              <AssetsWorkspace
                assets={assets}
                projectDocument={projectDocument}
                readinessItems={readinessItems}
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
}: {
  firstGap: ReadinessItem | null;
  projectContext: CurrentProjectContext | null;
  projectDocument: NepalProjectDocument | null;
  readyCount: number;
  readinessItems: ReadinessItem[];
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
        />
      </div>
    </>
  );
}

function AssetsWorkspace({
  assets,
  projectDocument,
  readinessItems,
}: {
  assets: Asset[];
  projectDocument: NepalProjectDocument | null;
  readinessItems: ReadinessItem[];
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
        <AssetSummaryPanel assets={assets} projectDocument={projectDocument} />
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
}: {
  onProjectDocumentChange?: (document: NepalProjectDocument) => void;
  onSelectPage?: (pageId: string | undefined) => void;
  pages: Page[];
  projectDocument: NepalProjectDocument | null;
  readinessItems: ReadinessItem[];
  selectedPageId?: string;
}) {
  const orderedPages = useMemo(
    () => [...pages].sort((a, b) => a.order - b.order),
    [pages]
  );
  const defaultSelectedPageId =
    orderedPages.find((page) => page.status !== "preview-ready")?.id ??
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
}: {
  items: ReadinessItem[];
  projectDocument: NepalProjectDocument | null;
}) {
  const reviewCount = countReviewFields(projectDocument);
  const missingSlotCount = countMissingRequiredSlots(projectDocument);
  const missingAssetCount = countMissingAssetReferences(projectDocument);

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
}: {
  assets: Asset[];
  projectDocument: NepalProjectDocument | null;
}) {
  const memoryAssets = getMemoryEvidenceAssets(assets);
  const userAssets = assets.filter((asset) => asset.origin === "user").length;
  const reviewCount = countReviewFields(projectDocument);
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
  projectDocument,
}: {
  onProjectDocumentChange?: (document: NepalProjectDocument) => void;
  page: Page | null;
  projectDocument: NepalProjectDocument | null;
}) {
  const assets = projectDocument?.assets ?? [];
  const template = page ? getMechanismTemplate(page.mechanism.templateId) : undefined;
  const missingSlotsForPage = page ? countMissingSlotsForPage(page) : 0;
  const pageAssets = page ? page.assetIds.map((assetId) => findAsset(assets, assetId)) : [];
  const [viewMode, setViewMode] = useState<PageDetailViewMode>("preview");
  const [isDoodleEditorOpen, setIsDoodleEditorOpen] = useState(false);
  const [isTextEditorOpen, setIsTextEditorOpen] = useState(false);
  const [requestedDoodleId, setRequestedDoodleId] = useState("");
  const [requestedTextBinding, setRequestedTextBinding] =
    useState<PageTextBinding | null>(null);
  const paperPresetId = getProjectPaperPresetId(projectDocument);
  const paperPreset =
    canvasPaperPresets.find((preset) => preset.id === paperPresetId) ??
    canvasPaperPresets[1];

  useEffect(() => {
    applyCanvasPaperPreset(paperPreset);
  }, [paperPreset]);

  useEffect(() => {
    setRequestedDoodleId("");
    setRequestedTextBinding(null);
  }, [page?.id]);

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
    setViewMode("layout");
    setIsTextEditorOpen(false);
    setIsDoodleEditorOpen(true);

    if (doodleId) {
      setRequestedDoodleId(doodleId);
    }
  }

  function openTextEditor(binding?: PageTextBinding) {
    setViewMode(binding ? "layout" : "text");
    setIsDoodleEditorOpen(false);
    setIsTextEditorOpen(true);
    setRequestedTextBinding(binding ?? null);
  }

  function handleTextEditorOpenChange(open: boolean) {
    setIsTextEditorOpen(open);

    if (!open && viewMode === "text") {
      setViewMode("layout");
    }
  }

  const canEditCanvas = Boolean(projectDocument && onProjectDocumentChange);
  const canvasMode: PageCanvasMode =
    viewMode === "preview" ? "preview" : "edit";
  const hasSideEditorOpen = isDoodleEditorOpen || isTextEditorOpen;

  return (
    <section className="min-h-0 rounded-lg border border-border bg-card p-4">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
        <div className="grid min-w-0 flex-1 gap-1">
          <div className="flex min-w-0 items-center gap-2">
            <h3 className="m-0 min-w-0 truncate text-base font-semibold tracking-normal">
              {page.order + 1}. {fieldText(page.title) || "未命名页面"}
            </h3>
            <Badge variant={page.status === "preview-ready" ? "default" : "secondary"}>
              {pageStatusLabels[page.status]}
            </Badge>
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
              aria-pressed={viewMode === "layout"}
              disabled={!canEditCanvas}
              size="sm"
              type="button"
              variant={viewMode === "layout" ? "secondary" : "ghost"}
              onClick={() => setViewMode("layout")}
            >
              <MousePointer2 className="size-3" aria-hidden="true" />
              布局
            </Button>
            <Button
              aria-pressed={viewMode === "text"}
              disabled={!canEditCanvas}
              size="sm"
              type="button"
              variant={viewMode === "text" || isTextEditorOpen ? "secondary" : "ghost"}
              onClick={() => openTextEditor()}
            >
              <FileText className="size-3" aria-hidden="true" />
              文本
            </Button>
          </div>
          <div className="flex items-center gap-2 rounded-md border border-border bg-background p-1">
            {page.mechanism.templateId === "piano" ? (
              <PianoSongSelector
                disabled={!canEditCanvas}
                page={page}
                onSongChange={(songId) =>
                  writePage(updatePianoSongForPage(page, songId))
                }
              />
            ) : null}
            {projectDocument && onProjectDocumentChange ? (
              <Button
                aria-expanded={isDoodleEditorOpen}
                size="sm"
                type="button"
                variant={isDoodleEditorOpen ? "secondary" : "outline"}
                onClick={() => openDoodleEditor()}
              >
                <PenLine className="size-3" aria-hidden="true" />
                涂鸦
              </Button>
            ) : null}
            <CanvasPaperControls
              preset={paperPreset}
              presetId={paperPreset.id}
              onPresetChange={(nextPresetId) =>
                updateProjectPaperPreset(
                  projectDocument,
                  nextPresetId,
                  onProjectDocumentChange
                )
              }
            />
          </div>
        </div>
      </header>

      <div className="mt-4">
        <MechanismPreview
          assets={assets}
          canvasMode={canvasMode}
          canvasOuterClassName={
            hasSideEditorOpen ? "justify-start transition-all" : undefined
          }
          page={page}
          onEditDoodle={openDoodleEditor}
          onEditText={openTextEditor}
          onPageChange={canEditCanvas ? writePage : undefined}
        />
      </div>

      {projectDocument ? (
        <Sheet
          modal={false}
          open={isDoodleEditorOpen}
          onOpenChange={setIsDoodleEditorOpen}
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
              <SheetTitle>页面手写涂鸦</SheetTitle>
              <SheetDescription>
                编辑当前页面的自由涂鸦贴片和绑定到文字节点的手写覆盖层。
              </SheetDescription>
            </SheetHeader>
            <PageDoodleEditor
              preferredDoodleId={requestedDoodleId}
              onProjectDocumentChange={onProjectDocumentChange}
              page={page}
              projectDocument={projectDocument}
            />
          </SheetContent>
        </Sheet>
      ) : null}

      {projectDocument ? (
        <Sheet
          modal={false}
          open={isTextEditorOpen}
          onOpenChange={handleTextEditorOpenChange}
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
              <SheetTitle>页面文字编辑</SheetTitle>
              <SheetDescription>
                编辑当前页面的页面文字和机关文字槽位。
              </SheetDescription>
            </SheetHeader>
            <PageTextEditor
              preferredBinding={requestedTextBinding}
              onProjectDocumentChange={onProjectDocumentChange}
              page={page}
              projectDocument={projectDocument}
            />
          </SheetContent>
        </Sheet>
      ) : null}
    </section>
  );
}

function PianoSongSelector({
  disabled,
  onSongChange,
  page,
}: {
  disabled: boolean;
  onSongChange: (songId: PianoSongId) => void;
  page: Page;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const selectedSong = getPianoSong(page.mechanism.settings?.songId);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          aria-label={`曲目：${selectedSong.title}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
          disabled={disabled}
          type="button"
        >
          <Music2 className="size-3" aria-hidden="true" />
          曲目
          <span className="max-w-20 truncate text-muted-foreground">
            {selectedSong.title}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="z-[120] w-72 gap-2 p-2">
        <PopoverHeader className="px-1.5 py-1">
          <PopoverTitle>钢琴曲目</PopoverTitle>
        </PopoverHeader>
        <div className="grid gap-1">
          {pianoSongs.map((song) => {
            const isSelected = song.id === selectedSong.id;

            return (
              <button
                key={song.id}
                aria-pressed={isSelected}
                className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md border px-2.5 py-2 text-left transition-colors ${
                  isSelected
                    ? "border-primary/30 bg-primary/5"
                    : "border-transparent hover:border-border hover:bg-muted/60"
                }`}
                type="button"
                onClick={() => {
                  if (!isSelected) {
                    onSongChange(song.id);
                  }

                  setIsOpen(false);
                }}
              >
                <span
                  aria-hidden="true"
                  className="size-6 rounded-full border border-border shadow-sm"
                  style={
                    {
                      backgroundColor: song.activeColor,
                    } satisfies CSSProperties
                  }
                />
                <span className="grid min-w-0 gap-0.5">
                  <span className="text-xs font-medium text-foreground">
                    {song.title}
                  </span>
                  <span className="line-clamp-2 text-[0.6875rem] leading-4 text-muted-foreground">
                    {song.mood}
                  </span>
                </span>
                {isSelected ? (
                  <Check className="size-3.5 text-primary" aria-hidden="true" />
                ) : (
                  <span className="size-3.5" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function CanvasPaperControls({
  preset,
  presetId,
  onPresetChange,
}: {
  preset: CanvasPaperPreset;
  presetId: CanvasPaperPresetId;
  onPresetChange: (presetId: CanvasPaperPresetId) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label={`画布纸张：${preset.label}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
          type="button"
        >
          <Wallpaper className="size-3" aria-hidden="true" />
          <span
            aria-hidden="true"
            className="size-3 rounded-sm border border-border shadow-sm"
            style={
              {
                backgroundColor: preset.swatch,
              } satisfies CSSProperties
            }
          />
          {preset.label}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="z-[120] w-64 gap-2 p-2">
        <PopoverHeader className="px-1.5 py-1">
          <PopoverTitle>画布纸张</PopoverTitle>
        </PopoverHeader>
        <div className="grid gap-1">
          {canvasPaperPresets.map((option) => (
            <button
              key={option.id}
              aria-pressed={option.id === presetId}
              className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md border px-2.5 py-2 text-left transition-colors ${
                option.id === presetId
                  ? "border-primary/30 bg-primary/5"
                  : "border-transparent hover:border-border hover:bg-muted/60"
              }`}
              type="button"
              onClick={() => onPresetChange(option.id)}
            >
              <span
                aria-hidden="true"
                className="size-6 rounded border border-border shadow-sm"
                style={
                  {
                    backgroundColor: option.swatch,
                  } satisfies CSSProperties
                }
              />
              <span className="grid min-w-0 gap-0.5">
                <span className="text-xs font-medium text-foreground">
                  {option.label}
                </span>
                <span className="line-clamp-2 text-[0.6875rem] leading-4 text-muted-foreground">
                  {option.description}
                </span>
              </span>
              {option.id === presetId ? (
                <Check className="size-3.5 text-primary" aria-hidden="true" />
              ) : (
                <span className="size-3.5" aria-hidden="true" />
              )}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function applyCanvasPaperPreset(preset: CanvasPaperPreset) {
  if (typeof document === "undefined") {
    return;
  }

  const root = document.documentElement;

  Object.entries(preset.variables).forEach(([name, value]) => {
    root.style.setProperty(name, value);
  });
  root.dataset.canvasPaperPreset = preset.id;
}

function getProjectPaperPresetId(
  projectDocument: NepalProjectDocument | null
): CanvasPaperPresetId {
  const presetId = projectDocument?.theme?.paperPresetId;
  const matchedPreset = canvasPaperPresets.find(
    (preset) => preset.id === presetId
  );

  return matchedPreset?.id ?? "warm";
}

function updateProjectPaperPreset(
  projectDocument: NepalProjectDocument | null,
  paperPresetId: CanvasPaperPresetId,
  onProjectDocumentChange?: (document: NepalProjectDocument) => void
) {
  if (!projectDocument) {
    return;
  }

  const currentPresetId = getProjectPaperPresetId(projectDocument);

  if (currentPresetId === paperPresetId) {
    return;
  }

  onProjectDocumentChange?.({
    ...projectDocument,
    theme: {
      ...(projectDocument.theme ?? {}),
      paperPresetId,
    },
    updatedAt: new Date().toISOString(),
  });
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
    Boolean(fieldText(page.hiddenNote))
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
      fieldText(page.caption),
      fieldText(page.hiddenNote),
    ].join(" ");

    return /结尾|祝福|未来|最后/u.test(text);
  }).length;

  return assetSignals + pageSignals;
}

function countReviewFields(projectDocument: NepalProjectDocument | null) {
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

  projectDocument.pages.forEach((page) => {
    countField(page.title);
    countField(page.chapter);
    countField(page.story);
    countField(page.caption);
    countField(page.hiddenNote);
    countField(page.creatorNote);
    Object.values(page.mechanism.slots).forEach((slot) => {
      if (slot.type === "text") {
        countField(slot.field);
      }
    });
  });

  return count;
}

function countMissingRequiredSlots(projectDocument: NepalProjectDocument | null) {
  if (!projectDocument) {
    return 0;
  }

  return projectDocument.pages.reduce(
    (count, page) => count + countMissingSlotsForPage(page),
    0
  );
}

function countMissingSlotsForPage(page: Page) {
  const template = getMechanismTemplate(page.mechanism.templateId);

  if (!template) {
    return 0;
  }

  return template.requiredSlots.filter(
    (slot) => slot.required && !isSlotComplete(page.mechanism.slots[slot.id])
  ).length;
}

function isSlotComplete(slot?: SlotValue) {
  if (!slot) {
    return false;
  }

  if (slot.type === "text") {
    return fieldText(slot.field).length > 0;
  }

  if (slot.type === "asset") {
    return slot.assetId.trim().length > 0;
  }

  return slot.assetIds.length > 0;
}

function countMissingAssetReferences(projectDocument: NepalProjectDocument | null) {
  if (!projectDocument) {
    return 0;
  }

  const assetIds = new Set(projectDocument.assets.map((asset) => asset.id));
  const references = new Set<string>();

  projectDocument.pages.forEach((page) => {
    page.assetIds.forEach((assetId) => references.add(assetId));
    Object.values(page.mechanism.slots).forEach((slot) => {
      if (slot.type === "asset") {
        references.add(slot.assetId);
      }

      if (slot.type === "assetGroup") {
        slot.assetIds.forEach((assetId) => references.add(assetId));
      }
    });
  });

  return Array.from(references).filter((assetId) => !assetIds.has(assetId)).length;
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
