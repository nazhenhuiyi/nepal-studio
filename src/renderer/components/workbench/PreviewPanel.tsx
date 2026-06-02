import { useEffect, useMemo, useRef, useState } from "react";
import {
  useWorkbenchPreview,
  type RequestProjectAssetGenerationInput,
} from "@/app/WorkbenchContext";
import {
  AlertTriangle,
  Image,
  Images,
  Loader2,
  MessageSquareQuote,
  PenLine,
  FolderPlus,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { PageDetailPanel } from "@/components/workbench/PageDetailPanel";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  BriefRow,
  ColumnTitle,
  CompactMeta,
  EmptyLine,
  PanelHeader,
  ReadinessRow,
  SimpleActionPanel,
  StatusLine,
} from "@/components/workbench/workbench-primitives";
import {
  arrayFieldValues,
  assetCapabilityLabels,
  assetTypeLabels,
  assetUseLabels,
  countReviewFields,
  countValidationItems,
  deriveBriefSignals,
  fieldText,
  getGeneratedVisualAssets,
  getAssetUseCounts,
  getMemoryEvidenceAssets,
  getReadinessItems,
  getTopTags,
  type ReadinessItem,
} from "@/components/workbench/workbench-metrics";
import {
  assetCardChips,
  assetCardElementId,
  assetDetailText,
  generatedAssetChips,
  generatedAssetDetail,
  generatedAssetOriginText,
} from "@/components/workbench/asset-card-utils";
import {
  canUseAsProjectGenerationSource,
  formatAssetDeleteError,
  formatAssetGenerationError,
  generationDraftPlaceholder,
  generationRequestText,
  generationTypeDescription,
  generationTypeLabel,
  type ProjectGenerationQuickOption,
  projectGenerationSourceLabel,
} from "@/components/workbench/asset-generation-utils";
import {
  confirmAssetField,
  getAssetNextStep,
  getAssetReviewItems,
  reviewTextareaRows,
  type AssetReviewItem,
} from "@/components/workbench/asset-review-utils";
import { assetWorkspaceAnchors } from "@/components/workbench/workspaceAnchors";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { countSemanticQualityWarnings } from "@/components/workbench/semantic-warning-copy";
import { collectPageAssetRefs } from "@shared/mechanisms/asset-slots";
import {
  projectValidationByPageId,
  validateProjectDocument,
} from "@shared/validation/project-document";
import { projectAssetImageSource } from "@/lib/project-asset-source";
import { CHAT_IMAGE_ATTACHMENT_MIME_TYPES } from "@shared/types/chat";
import { cn } from "@/lib/utils";
import type {
  Asset,
  CurrentProjectContext,
  DeleteProjectAssetResult,
  NepalProjectDocument,
  Page,
  ProjectNotes,
} from "@shared/types";
import type { PageValidation, ProjectValidation } from "@shared/types";

export function PreviewPanel() {
  const {
    activeTab,
    deleteProjectAsset,
    isRunning,
    isSavingAttachments,
    onAddProjectAssetAttachments,
    onSelectPage,
    projectContext,
    projectDocument,
    projectNotes,
    recentGeneratedAssetId,
    selectedPageId,
    writeProjectDocument,
  } = useWorkbenchPreview();
  const assets = projectDocument?.assets ?? [];
  const pages = projectDocument?.pages ?? [];
  const readinessItems = getReadinessItems(
    projectDocument,
    projectContext,
    projectNotes
  );
  const readyCount = readinessItems.filter((item) => item.ready).length;
  const firstGap = readinessItems.find((item) => !item.ready) ?? null;
  const validation = useMemo(
    () =>
      projectDocument
        ? validateProjectDocument(
            projectContext?.projectId ?? "local",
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
                projectNotes={projectNotes}
                readyCount={readyCount}
                readinessItems={readinessItems}
                validation={validation}
              />
            ) : null}

            {activeTab === "Assets" ? (
              <AssetsWorkspace
                assets={assets}
                deleteProjectAsset={deleteProjectAsset}
                isRunning={isRunning}
                isSavingAttachments={isSavingAttachments}
                onAddProjectAssetAttachments={onAddProjectAssetAttachments}
                projectContext={projectContext}
                projectDocument={projectDocument}
                recentGeneratedAssetId={recentGeneratedAssetId}
                validation={validation}
                writeProjectDocument={writeProjectDocument}
              />
            ) : null}

            {activeTab === "Arrangement" ? (
              <ArrangementWorkspace
                onSelectPage={onSelectPage}
                pages={pages}
                projectContext={projectContext}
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
  projectNotes,
  readyCount,
  readinessItems,
  validation,
}: {
  firstGap: ReadinessItem | null;
  projectContext: CurrentProjectContext | null;
  projectDocument: NepalProjectDocument | null;
  projectNotes: ProjectNotes;
  readyCount: number;
  readinessItems: ReadinessItem[];
  validation: ProjectValidation | null;
}) {
  return (
    <>
      <NextStepPanel
        firstGap={firstGap}
        missingAssetCount={countValidationItems(validation, "missingAssets")}
        missingSlotCount={countValidationItems(validation, "missingSlots")}
        pageCount={projectDocument?.pages.length ?? 0}
        readyCount={readyCount}
        reviewCount={countReviewFields(projectDocument, validation)}
        semanticWarningCount={countSemanticQualityWarnings(validation)}
        totalCount={readinessItems.length}
      />

      <div className="grid grid-cols-[minmax(0,1fr)_320px] gap-4">
        <BriefPanel
          projectContext={projectContext}
          projectNotes={projectNotes}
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
  deleteProjectAsset,
  isRunning,
  isSavingAttachments,
  onAddProjectAssetAttachments,
  projectContext,
  projectDocument,
  recentGeneratedAssetId,
  validation,
  writeProjectDocument,
}: {
  assets: Asset[];
  deleteProjectAsset: (assetId: string) => Promise<DeleteProjectAssetResult>;
  isRunning: boolean;
  isSavingAttachments: boolean;
  onAddProjectAssetAttachments: (files: File[]) => void;
  projectContext: CurrentProjectContext | null;
  projectDocument: NepalProjectDocument | null;
  recentGeneratedAssetId: string | null;
  validation: ProjectValidation | null;
  writeProjectDocument: (document: NepalProjectDocument) => void;
}) {
  return (
    <>
      <div className="scroll-mt-6" id={assetWorkspaceAnchors.nextStep}>
        <AssetNextStepPanel
          assets={assets}
          isRunning={isRunning}
          isSavingAttachments={isSavingAttachments}
          onAddProjectAssetAttachments={onAddProjectAssetAttachments}
          projectDocument={projectDocument}
          validation={validation}
          writeProjectDocument={writeProjectDocument}
        />
      </div>

      <div className="scroll-mt-6" id={assetWorkspaceAnchors.library}>
        <AssetEvidencePanel
          assets={assets}
          deleteProjectAsset={deleteProjectAsset}
          highlightedAssetId={recentGeneratedAssetId}
          onAddProjectAssetAttachments={onAddProjectAssetAttachments}
          projectDocument={projectDocument}
          projectRootPath={projectContext?.projectPath}
        />
      </div>
    </>
  );
}

function AssetNextStepPanel({
  assets,
  isRunning,
  isSavingAttachments,
  onAddProjectAssetAttachments,
  projectDocument,
  validation,
  writeProjectDocument,
}: {
  assets: Asset[];
  isRunning: boolean;
  isSavingAttachments: boolean;
  onAddProjectAssetAttachments: (files: File[]) => void;
  projectDocument: NepalProjectDocument | null;
  validation: ProjectValidation | null;
  writeProjectDocument: (document: NepalProjectDocument) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isReviewDialogOpen, setIsReviewDialogOpen] = useState(false);
  const nextStep = getAssetNextStep(assets, validation);
  const memoryAssets = getMemoryEvidenceAssets(assets);
  const generatedAssets = getGeneratedVisualAssets(assets);
  const userAssets = assets.filter((asset) => asset.origin === "user").length;
  const assetReviewItems = getAssetReviewItems(assets);
  const missingAssetCount = countValidationItems(validation, "missingAssets");
  const isBusy = isRunning || isSavingAttachments;

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        accept={CHAT_IMAGE_ATTACHMENT_MIME_TYPES.join(",")}
        multiple
        disabled={isBusy}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);

          if (files.length > 0) {
            onAddProjectAssetAttachments(files);
          }

          event.currentTarget.value = "";
        }}
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="grid min-w-0 gap-2">
          <p className="m-0 flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Images className="size-3.5" aria-hidden="true" />
            素材下一步
          </p>
          <h3 className="m-0 text-lg font-semibold tracking-normal">
            {nextStep.title}
          </h3>
          <div className="grid gap-1 text-sm leading-6">
            <p className="m-0 text-muted-foreground">{nextStep.body}</p>
            <p className="m-0 text-foreground">{nextStep.prompt}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 lg:justify-end">
          <Button
            disabled={isBusy}
            type="button"
            onClick={() => inputRef.current?.click()}
          >
            <FolderPlus aria-hidden="true" />
            导入真实素材
          </Button>
          {assetReviewItems.length > 0 ? (
            <Button
              disabled={!projectDocument}
              type="button"
              variant="secondary"
              onClick={() => setIsReviewDialogOpen(true)}
            >
              <ShieldCheck aria-hidden="true" />
              确认文案 {assetReviewItems.length}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            onClick={() => scrollToWorkspaceAnchor(assetWorkspaceAnchors.library)}
          >
            <Images aria-hidden="true" />
            查看素材库
          </Button>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
        <AssetStatusPill
          label="用户来源"
          value={userAssets > 0 ? String(userAssets) : "待补"}
          tone={userAssets > 0 ? "quiet" : "attention"}
        />
        <AssetStatusPill
          label="记忆线索"
          value={`${memoryAssets.length}/3`}
          tone={memoryAssets.length >= 3 ? "ready" : "attention"}
        />
        <AssetStatusPill
          label="AI 装饰"
          value={String(generatedAssets.length)}
          tone="quiet"
        />
        <AssetStatusPill
          label="文案确认"
          value={assetReviewItems.length > 0 ? String(assetReviewItems.length) : "完成"}
          tone={assetReviewItems.length > 0 ? "attention" : "ready"}
        />
        {missingAssetCount > 0 ? (
          <AssetStatusPill
            label="引用异常"
            value={String(missingAssetCount)}
            tone="attention"
          />
        ) : null}
      </div>

      <AssetCopyReviewDialog
        items={assetReviewItems}
        open={isReviewDialogOpen}
        projectDocument={projectDocument}
        onOpenChange={setIsReviewDialogOpen}
        writeProjectDocument={writeProjectDocument}
      />
    </section>
  );
}

function AssetStatusPill({
  label,
  tone,
  value,
}: {
  label: string;
  tone: "attention" | "quiet" | "ready";
  value: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs",
        tone === "attention"
          ? "border-amber-300/60 bg-amber-50 text-amber-900"
          : "",
        tone === "ready"
          ? "border-primary/25 bg-primary/10 text-primary"
          : "",
        tone === "quiet" ? "border-border bg-muted/40 text-muted-foreground" : ""
      )}
    >
      <span>{label}</span>
      <span className="font-semibold text-foreground">{value}</span>
    </span>
  );
}

function scrollToWorkspaceAnchor(anchorId: string) {
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      document
        .getElementById(anchorId)
        ?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  });
}

function ArrangementWorkspace({
  onSelectPage,
  pages,
  projectContext,
  projectDocument,
  readinessItems,
  selectedPageId,
  validation,
}: {
  onSelectPage?: (pageId: string | undefined) => void;
  pages: Page[];
  projectContext: CurrentProjectContext | null;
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
  const pageGap = readinessItems.find((item) => item.id === "page_draft" && !item.ready);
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
          prompt={pageGap?.prompt ?? "素材和记忆够用后，让 Codex 先排一版页面草稿。"}
        />
      ) : (
        <div className="min-h-[620px]">
          <PageDetailPanel
            page={selectedPage}
            pageValidation={
              selectedPage ? validationByPageId.get(selectedPage.id) : undefined
            }
            projectDocument={projectDocument}
            projectRootPath={projectContext?.projectPath}
          />
        </div>
      )}
    </>
  );
}

function NextStepPanel({
  firstGap,
  missingAssetCount,
  missingSlotCount,
  pageCount,
  readyCount,
  reviewCount,
  semanticWarningCount,
  totalCount,
}: {
  firstGap: ReadinessItem | null;
  missingAssetCount: number;
  missingSlotCount: number;
  pageCount: number;
  readyCount: number;
  reviewCount: number;
  semanticWarningCount: number;
  totalCount: number;
}) {
  const progressPercent = Math.round((readyCount / totalCount) * 100);
  const completeStep = getCompleteMemoryStep({
    missingAssetCount,
    missingSlotCount,
    pageCount,
    reviewCount,
    semanticWarningCount,
  });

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
                {completeStep.title}
              </h3>
              <p className="m-0 text-sm leading-6 text-muted-foreground">
                {completeStep.body}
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

function getCompleteMemoryStep({
  missingAssetCount,
  missingSlotCount,
  pageCount,
  reviewCount,
  semanticWarningCount,
}: {
  missingAssetCount: number;
  missingSlotCount: number;
  pageCount: number;
  reviewCount: number;
  semanticWarningCount: number;
}) {
  if (missingAssetCount > 0) {
    return {
      title: "先修素材引用",
      body: `还有 ${missingAssetCount} 处页面引用找不到素材。先到编排页换成现有素材，或重新绑定。`,
    };
  }

  if (missingSlotCount > 0) {
    return {
      title: "补齐机关内容",
      body: `还有 ${missingSlotCount} 个机关内容没填完整。先补默认画面、揭示文案或必要素材。`,
    };
  }

  if (semanticWarningCount > 0) {
    return {
      title: "打磨内容质感",
      body: `还有 ${semanticWarningCount} 个内容质检提醒。重点看文字是否像礼物、机关是否太吵。`,
    };
  }

  if (reviewCount > 0) {
    return {
      title: "去编排页翻一遍",
      body: `已有 ${pageCount} 页草稿。先逐页看画面、交互和结尾余味；${reviewCount} 条 AI 整理文字可以在送出前确认。`,
    };
  }

  if (pageCount > 0) {
    return {
      title: "进入送出前检查",
      body: "页面草稿已经齐了。到编排页逐页看画面、交互、遮挡和结尾余味。",
    };
  }

  return {
    title: "可以生成页面草稿",
    body: "素材和底稿已经够用。可以让 Codex 先排一版页面，再逐页确认真实性和机关内容。",
  };
}

function BriefPanel({
  projectContext,
  projectNotes,
}: {
  projectContext: CurrentProjectContext | null;
  projectNotes: ProjectNotes;
}) {
  const briefSignals = deriveBriefSignals(projectNotes, { maxLength: null });
  const title = projectContext?.projectTitle || "未命名记忆书";
  const hasBriefContent = Object.values(briefSignals).some(
    (value) => value.trim().length > 0
  );

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <PanelHeader
        icon={<PenLine className="size-3.5" aria-hidden="true" />}
        title="创作底稿"
        badge="导演便签"
      />

      <div className="mt-4 grid gap-4">
        <div className="grid min-w-0 gap-1">
          <h3 className="m-0 break-words text-base font-semibold tracking-normal">
            {title}
          </h3>
          {!hasBriefContent ? (
            <p className="m-0 break-words text-sm leading-6 text-muted-foreground">
              先在 brief.md 里留下这份礼物为什么值得做。
            </p>
          ) : null}
        </div>

        <div className="grid gap-3 border-t border-border pt-4">
          <BriefRow
            icon={<UserRound className="size-3.5" aria-hidden="true" />}
            label="送给谁"
            value={briefSignals.recipientAndRelationship || "待补充"}
            detail="礼物送给谁，以及彼此是什么关系"
          />
          <BriefRow
            icon={<MessageSquareQuote className="size-3.5" aria-hidden="true" />}
            label="为什么想送"
            value={briefSignals.motivation || "待补充"}
            detail="这本礼物书为什么值得做"
          />
          <BriefRow
            icon={<Images className="size-3.5" aria-hidden="true" />}
            label="真实记忆"
            value={briefSignals.memorySummary || "待补充"}
            detail="可以放心引用的真实线索"
          />
          <BriefRow
            icon={<MessageSquareQuote className="size-3.5" aria-hidden="true" />}
            label="用户原话"
            value={briefSignals.userOriginalLines || "待补充"}
            detail="尽量保留用户自己的说法"
          />
          <BriefRow
            icon={<Target className="size-3.5" aria-hidden="true" />}
            label="页面线索"
            value={briefSignals.pageIdeas || "待补充"}
            detail="哪些内容可以直接进入页面"
          />
          <BriefRow
            icon={<ShieldCheck className="size-3.5" aria-hidden="true" />}
            label="怎么说"
            value={briefSignals.voiceAndTone || "待补充"}
            detail="语气、分寸和表达方向"
          />
          <BriefRow
            icon={<ShieldCheck className="size-3.5" aria-hidden="true" />}
            label="不能乱写"
            value={briefSignals.boundaries || "待补充"}
            detail="真实边界，不替用户编故事"
          />
          <BriefRow
            icon={<AlertTriangle className="size-3.5" aria-hidden="true" />}
            label="仍待确认"
            value={briefSignals.openQuestions || "暂无"}
            detail="送出前需要用户再看一眼"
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
  const semanticWarningCount = countSemanticQualityWarnings(validation);

  return (
    <section className="rounded-lg border border-border bg-card p-5">
      <PanelHeader
        icon={<ShieldCheck className="size-3.5" aria-hidden="true" />}
        title="准备清单"
        badge={`${items.filter((item) => item.ready).length}/${items.length}`}
      />

      <div className="mt-4 grid gap-2">
        {items.slice(0, 8).map((item) => (
          <ReadinessRow key={item.id} item={item} />
        ))}
      </div>

      <div className="mt-4 grid gap-1 border-t border-border pt-4 text-xs text-muted-foreground">
        <StatusLine label="待确认文字" value={reviewCount} />
        <StatusLine label="缺机关内容" value={missingSlotCount} />
        <StatusLine label="素材引用异常" value={missingAssetCount} />
        <StatusLine label="内容质检问题" value={semanticWarningCount} />
      </div>
    </section>
  );
}

const projectGenerationBirthdayOptions = [
  {
    description: "透明头像贴纸",
    id: "birthday-sticker",
    label: "生日贴纸",
    outputCapability: "transparent-cutout",
    requiresImage: true,
    userRequest: "把项目图片或参考图生成手作生日头像贴纸。",
  },
  {
    description: "纪念邮票边框",
    id: "birthday-stamp",
    label: "生日邮票",
    outputCapability: "stamp",
    requiresImage: true,
    userRequest: "把项目图片或参考图生成虚构生日纪念邮票风小物。",
  },
  {
    description: "圆形生日邮戳",
    id: "birthday-postmark",
    label: "生日邮戳",
    outputCapability: "stamp",
    requiresImage: true,
    userRequest: "把项目图片或参考图生成虚构生日纪念邮戳，不写真实地点、日期或官方标识。",
  },
  {
    description: "手绘相框磁贴",
    id: "birthday-magnet",
    label: "生日冰箱贴",
    outputCapability: "magnet-card",
    requiresImage: true,
    userRequest: "把项目图片或参考图生成手绘生日头像冰箱贴或小相框。",
  },
] satisfies ProjectGenerationQuickOption[];

type ProjectAssetGenerationTypeId =
  | "freeform"
  | (typeof projectGenerationBirthdayOptions)[number]["id"];

export function ProjectAssetGenerationPanel({
  assets,
  generationWarning,
  isRunning,
  isSavingAttachments,
  layout = "workspace",
  onGenerateAsset,
  onDismissGenerationWarning,
  projectRootPath,
  recentGeneratedAssetId,
}: {
  assets: Asset[];
  generationWarning: string | null;
  isRunning: boolean;
  isSavingAttachments: boolean;
  layout?: "sidebar" | "workspace";
  onGenerateAsset: (input: RequestProjectAssetGenerationInput) => Promise<void>;
  onDismissGenerationWarning: () => void;
  projectRootPath?: string;
  recentGeneratedAssetId: string | null;
}) {
  const referenceInputRef = useRef<HTMLInputElement>(null);
  const sourceAssets = useMemo(
    () =>
      assets.filter((asset) =>
        canUseAsProjectGenerationSource(asset, projectRootPath)
      ),
    [assets, projectRootPath]
  );
  const [draft, setDraft] = useState("");
  const [referenceFiles, setReferenceFiles] = useState<File[]>([]);
  const [selectedSourceAssetId, setSelectedSourceAssetId] = useState("");
  const [selectedTypeId, setSelectedTypeId] =
    useState<ProjectAssetGenerationTypeId>("freeform");
  const [runningAction, setRunningAction] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const isBusy = isRunning || isSavingAttachments || Boolean(runningAction);
  const isSidebarLayout = layout === "sidebar";
  const generatedVisualAssetCount = getGeneratedVisualAssets(assets).length;
  const selectedSourceAsset = sourceAssets.find(
    (asset) => asset.id === selectedSourceAssetId
  );
  const selectedSourceImageSource = projectAssetImageSource(
    selectedSourceAsset,
    projectRootPath
  );
  const selectedGenerationType =
    selectedTypeId === "freeform"
      ? undefined
      : projectGenerationBirthdayOptions.find((option) => option.id === selectedTypeId);
  const hasGenerationImageInput =
    Boolean(selectedSourceAsset) || referenceFiles.length > 0;

  useEffect(() => {
    setSelectedSourceAssetId((currentId) =>
      sourceAssets.some((asset) => asset.id === currentId)
        ? currentId
        : ""
    );
  }, [sourceAssets]);

  async function handleGenerateAsset() {
    if (selectedGenerationType?.requiresImage && !hasGenerationImageInput) {
      setErrorMessage("这个生成类型需要一张项目图片或参考图。");
      return;
    }

    const userRequest = generationRequestText({
      draft,
      hasReferenceFiles: referenceFiles.length > 0,
      selectedOption: selectedGenerationType,
      selectedSourceAsset,
    });

    if (!userRequest) {
      setErrorMessage("先写一句想生成什么素材，或选择一张参考图/项目图片。");
      return;
    }

    setRunningAction("freeform");
    setErrorMessage("");
    setIsDialogOpen(false);

    try {
      await onGenerateAsset({
        outputCapability: selectedGenerationType?.outputCapability,
        referenceFiles,
        sourceAssetIds: selectedSourceAssetId ? [selectedSourceAssetId] : [],
        title: selectedGenerationType?.label,
        userRequest,
      });
      setDraft("");
      setReferenceFiles([]);
    } catch (error) {
      setErrorMessage(formatAssetGenerationError(error));
    } finally {
      setRunningAction("");
    }
  }

  function handleDialogOpenChange(open: boolean) {
    setIsDialogOpen(open);

    if (open || !runningAction) {
      setErrorMessage("");
    }
  }

  return (
    <section
      className={cn(
        "rounded-lg border border-border bg-card",
        isSidebarLayout ? "p-3" : "p-5"
      )}
    >
      <input
        ref={referenceInputRef}
        type="file"
        className="hidden"
        accept={CHAT_IMAGE_ATTACHMENT_MIME_TYPES.join(",")}
        multiple
        disabled={isBusy}
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);

          if (files.length > 0) {
            setReferenceFiles((currentFiles) =>
              [...currentFiles, ...files].slice(0, 4)
            );
          }

          event.currentTarget.value = "";
        }}
      />

      <PanelHeader
        icon={<Sparkles className="size-3.5" aria-hidden="true" />}
        title={isSidebarLayout ? "生成小物" : "生成项目素材"}
        badge={`${generatedVisualAssetCount} 个 AI`}
      />

      <div className={cn("grid", isSidebarLayout ? "mt-3 gap-3" : "mt-4 gap-4")}>
        {isSidebarLayout ? (
          <div className="grid gap-3 rounded-md border border-border bg-background/65 p-3">
            <p className="m-0 text-xs leading-5 text-muted-foreground">
              做贴纸、邮票、邮戳、冰箱贴、小卡片或内容场景，结果进 AI 区。
            </p>
            <div className="grid grid-cols-2 gap-1.5 text-[0.68rem] text-muted-foreground">
              <span className="rounded-sm bg-muted px-2 py-1">
                {sourceAssets.length} 张项目源图
              </span>
              <span className="rounded-sm bg-muted px-2 py-1">
                {projectGenerationBirthdayOptions.length} 个生日类型
              </span>
            </div>
            <Button
              className="w-full justify-start"
              disabled={isBusy}
              type="button"
              onClick={() => setIsDialogOpen(true)}
            >
              {isBusy ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              生成新素材
            </Button>
          </div>
        ) : (
          <div className="grid gap-3 rounded-md border border-border bg-background/65 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="grid min-w-0 gap-2">
              <h3 className="m-0 text-base font-semibold tracking-normal">
                AI 派生装饰
              </h3>
              <p className="m-0 max-w-[720px] text-sm leading-6 text-muted-foreground">
                选类型、写描述、加图片；生成后进入下方 AI 生成素材。
              </p>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">
                  {sourceAssets.length > 0
                    ? `${sourceAssets.length} 张源图可选`
                    : "可直接描述生成"}
                </Badge>
                <Badge variant="outline">参考图不进入证据</Badge>
              </div>
            </div>
            <Button disabled={isBusy} type="button" onClick={() => setIsDialogOpen(true)}>
              {isBusy ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              生成新素材
            </Button>
          </div>
        )}

        {!isDialogOpen && errorMessage ? (
          <p className="m-0 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
            {errorMessage}
          </p>
        ) : null}
        {generationWarning ? (
          <div className="flex items-start justify-between gap-3 rounded-md border border-amber-300/50 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
            <span>{generationWarning}</span>
            <button
              className="shrink-0 rounded px-1 text-amber-800 hover:bg-amber-100"
              type="button"
              onClick={onDismissGenerationWarning}
            >
              知道了
            </button>
          </div>
        ) : null}
        {recentGeneratedAssetId && !generationWarning ? (
          <p className="m-0 rounded-md border border-primary/25 bg-primary/10 px-3 py-2 text-xs leading-5 text-foreground">
            新素材已进入下方 AI 生成素材区，并已高亮显示。
          </p>
        ) : null}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="grid max-h-[min(820px,calc(100vh-48px))] max-w-[calc(100vw-40px)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-[780px]">
          <DialogHeader className="border-b border-border px-6 py-5">
            <DialogTitle>生成项目素材</DialogTitle>
            <DialogDescription>
              先选类型，再写补充；项目图片和参考图都可以参与生成。
            </DialogDescription>
          </DialogHeader>

          <div className="grid min-h-0 gap-5 overflow-y-auto px-6 py-5">
            <div className="grid gap-2">
              <div className="flex items-center justify-between gap-3">
                <p className="m-0 text-xs font-medium text-muted-foreground">
                  生成类型
                </p>
                {selectedGenerationType ? (
                  <Badge variant="outline">需要图片</Badge>
                ) : (
                  <Badge variant="secondary">自由描述</Badge>
                )}
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(128px,1fr))] gap-2">
                <GenerationTypeButton
                  description="小卡片、小贴纸或装饰都可以"
                  disabled={isBusy}
                  label="自由素材"
                  selected={selectedTypeId === "freeform"}
                  onClick={() => {
                    setSelectedTypeId("freeform");
                    setErrorMessage("");
                  }}
                />
                {projectGenerationBirthdayOptions.map((option) => (
                  <GenerationTypeButton
                    description={generationTypeDescription(option)}
                    disabled={isBusy}
                    key={option.id}
                    label={generationTypeLabel(option)}
                    selected={selectedTypeId === option.id}
                    onClick={() => {
                      setSelectedTypeId(option.id);
                      setErrorMessage("");
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
              <label className="grid min-w-0 gap-2 text-xs font-medium text-muted-foreground">
                描述补充
                <Textarea
                  className="min-h-32 resize-none bg-background text-sm font-normal leading-6 text-foreground"
                  disabled={isBusy}
                  placeholder={generationDraftPlaceholder(selectedGenerationType)}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                />
              </label>

              <div className="grid min-w-0 content-start gap-3">
                <label className="grid gap-2 text-xs font-medium text-muted-foreground">
                  项目图片
                  <select
                    className="h-9 min-w-0 rounded-md border border-input bg-background px-2 text-xs font-normal text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                    disabled={sourceAssets.length === 0 || isBusy}
                    value={selectedSourceAssetId}
                    onChange={(event) =>
                      setSelectedSourceAssetId(event.target.value)
                    }
                  >
                    {sourceAssets.length > 0 ? (
                      <>
                        <option value="">不使用项目图片</option>
                        {sourceAssets.map((asset) => (
                          <option key={asset.id} value={asset.id}>
                            {projectGenerationSourceLabel(asset)}
                          </option>
                        ))}
                      </>
                    ) : (
                      <option value="">没有可选项目源图</option>
                    )}
                  </select>
                </label>

                {selectedSourceAsset && selectedSourceImageSource ? (
                  <SourceAssetPreview
                    asset={selectedSourceAsset}
                    imageSource={selectedSourceImageSource}
                  />
                ) : null}
                {sourceAssets.length === 0 ? (
                  <p className="m-0 text-[0.6875rem] leading-4 text-muted-foreground">
                    项目源图需来自已导入的 JPG/PNG/WebP；临时图片请用参考图。
                  </p>
                ) : null}

                <div className="grid gap-2">
                  <Button
                    className="justify-start"
                    disabled={isBusy}
                    type="button"
                    variant="outline"
                    onClick={() => referenceInputRef.current?.click()}
                  >
                    <Image aria-hidden="true" />
                    添加参考图
                  </Button>
                  <p className="m-0 text-[0.6875rem] leading-4 text-muted-foreground">
                    可当头像或风格参考，不进入真实素材证据。
                  </p>
                  <ReferenceFilePreviewList
                    files={referenceFiles}
                    onRemove={(index) =>
                      setReferenceFiles((currentFiles) =>
                        currentFiles.filter(
                          (_, fileIndex) => fileIndex !== index
                        )
                      )
                    }
                  />
                </div>
              </div>
            </div>

            {errorMessage ? (
              <p className="m-0 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
                {errorMessage}
              </p>
            ) : null}
          </div>

          <DialogFooter className="border-t border-border bg-card/95 px-6 py-4">
            <span className="mr-auto hidden text-xs text-muted-foreground sm:inline">
              类型：{selectedGenerationType ? generationTypeLabel(selectedGenerationType) : "自由素材"}
            </span>
            {referenceFiles.length > 0 ? (
              <Button
                disabled={isBusy}
                type="button"
                variant="ghost"
                onClick={() => setReferenceFiles([])}
              >
                清空参考图
              </Button>
            ) : null}
            <Button
              disabled={isBusy}
              type="button"
              variant="outline"
              onClick={() => setIsDialogOpen(false)}
            >
              取消
            </Button>
            <Button
              disabled={isBusy}
              type="button"
              onClick={() => void handleGenerateAsset()}
            >
              {runningAction === "freeform" ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles aria-hidden="true" />
              )}
              生成到项目素材
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function SourceAssetPreview({
  asset,
  imageSource,
}: {
  asset: Asset;
  imageSource: string;
}) {
  const title = projectGenerationSourceLabel(asset);

  return (
    <div className="grid grid-cols-[48px_minmax(0,1fr)] items-center gap-2 rounded-md border border-border bg-background/75 p-2">
      <span className="relative block aspect-square overflow-hidden rounded bg-muted">
        <AssetPhotoImage
          alt={title}
          className="h-full w-full object-cover"
          src={imageSource}
        />
      </span>
      <div className="grid min-w-0 gap-0.5">
        <span className="truncate text-xs font-medium text-foreground">
          {title}
        </span>
        <span className="truncate text-[0.6875rem] text-muted-foreground">
          项目源图，只作为生成参考
        </span>
      </div>
    </div>
  );
}

function ReferenceFilePreviewList({
  files,
  onRemove,
}: {
  files: File[];
  onRemove: (index: number) => void;
}) {
  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
      })),
    [files]
  );

  useEffect(
    () => () => {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    },
    [previews]
  );

  if (previews.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-2">
      {previews.map((preview, index) => (
        <div
          className="grid grid-cols-[42px_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-background/75 p-2"
          key={`${preview.file.name}-${preview.file.size}-${index}`}
        >
          <span className="block aspect-square overflow-hidden rounded bg-muted">
            <img
              alt=""
              className="h-full w-full object-cover"
              decoding="async"
              draggable={false}
              src={preview.url}
            />
          </span>
          <span className="truncate text-xs text-foreground">
            {preview.file.name || "参考图"}
          </span>
          <Button
            aria-label={`移除参考图：${preview.file.name || "参考图"}`}
            size="icon-sm"
            type="button"
            variant="ghost"
            onClick={() => onRemove(index)}
          >
            <X aria-hidden="true" />
          </Button>
        </div>
      ))}
    </div>
  );
}

function GenerationTypeButton({
  description,
  disabled,
  label,
  onClick,
  selected,
}: {
  description: string;
  disabled: boolean;
  label: string;
  onClick: () => void;
  selected: boolean;
}) {
  return (
    <button
      aria-pressed={selected}
      className={cn(
        "grid min-h-[68px] gap-1 rounded-md border px-3 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
        selected
          ? "border-primary/50 bg-primary/10 text-primary"
          : "border-border bg-background text-foreground hover:border-primary/25 hover:bg-muted/45"
      )}
      disabled={disabled}
      type="button"
      onClick={onClick}
    >
      <span className="font-semibold">{label}</span>
      <span
        className={cn(
          "line-clamp-2 leading-4",
          selected ? "text-primary/80" : "text-muted-foreground"
        )}
      >
        {description}
      </span>
    </button>
  );
}

function AssetEvidencePanel({
  assets,
  deleteProjectAsset,
  highlightedAssetId,
  onAddProjectAssetAttachments,
  projectDocument,
  projectRootPath,
}: {
  assets: Asset[];
  deleteProjectAsset: (assetId: string) => Promise<DeleteProjectAssetResult>;
  highlightedAssetId: string | null;
  onAddProjectAssetAttachments: (files: File[]) => void;
  projectDocument: NepalProjectDocument | null;
  projectRootPath?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewAsset, setPreviewAsset] = useState<Asset | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<Asset | null>(null);
  const [deletingAssetId, setDeletingAssetId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const memoryAssets = getMemoryEvidenceAssets(assets);
  const photoAssets = memoryAssets.filter((asset) =>
    Boolean(projectAssetImageSource(asset, projectRootPath))
  );
  const generatedAssets = getGeneratedVisualAssets(assets).filter((asset) =>
    Boolean(projectAssetImageSource(asset, projectRootPath))
  );
  const topTags = getTopTags(assets);
  const useCounts = getAssetUseCounts(assets);

  useEffect(() => {
    if (
      !highlightedAssetId ||
      !generatedAssets.some((asset) => asset.id === highlightedAssetId)
    ) {
      return;
    }

    document
      .getElementById(assetCardElementId(highlightedAssetId))
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [generatedAssets, highlightedAssetId]);

  async function handleConfirmDelete() {
    if (!deleteCandidate || deletingAssetId) {
      return;
    }

    setDeletingAssetId(deleteCandidate.id);
    setDeleteError(null);

    try {
      await deleteProjectAsset(deleteCandidate.id);

      if (previewAsset?.id === deleteCandidate.id) {
        setPreviewAsset(null);
      }

      setDeleteCandidate(null);
    } catch (error) {
      setDeleteError(formatAssetDeleteError(error));
    } finally {
      setDeletingAssetId(null);
    }
  }

  return (
    <>
      <section className="rounded-lg border border-border bg-card p-5">
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          accept={CHAT_IMAGE_ATTACHMENT_MIME_TYPES.join(",")}
          multiple
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);

            if (files.length > 0) {
              onAddProjectAssetAttachments(files);
            }

            event.currentTarget.value = "";
          }}
        />
        <PanelHeader
          icon={<Images className="size-3.5" aria-hidden="true" />}
          title="项目素材库"
          badge={`${photoAssets.length + generatedAssets.length} 条可见`}
        />

        <div className="mt-4 grid min-w-0 content-start gap-4">
          <ColumnTitle
            title="真实素材"
            meta={`${photoAssets.length} 张真实照片`}
          />
          {photoAssets.length > 0 ? (
            <TooltipProvider>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(136px,1fr))] gap-3">
                {photoAssets.map((asset) => (
                  <AssetPhotoCard
                    asset={asset}
                    badge={assetTypeLabels[asset.type]}
                    chips={assetCardChips(asset)}
                    elementId={assetCardElementId(asset.id)}
                    highlighted={highlightedAssetId === asset.id}
                    imageSource={projectAssetImageSource(asset, projectRootPath)}
                    isDeleting={deletingAssetId === asset.id}
                    key={asset.id}
                    onDelete={() => {
                      setDeleteError(null);
                      setDeleteCandidate(asset);
                    }}
                    onPreview={() => setPreviewAsset(asset)}
                  />
                ))}
              </div>
            </TooltipProvider>
          ) : (
            <div className="grid gap-3 rounded-md border border-dashed border-border p-4">
              <EmptyLine text="还没有可展示的照片素材，先导入一张真实照片。" />
              <Button
                className="w-fit"
                type="button"
                variant="secondary"
                onClick={() => inputRef.current?.click()}
              >
                <FolderPlus aria-hidden="true" />
                导入记忆素材
              </Button>
            </div>
          )}

          <div className="border-t border-border pt-4">
            <ColumnTitle
              title="AI 生成素材"
              meta={`${generatedAssets.length} 个派生素材`}
            />
            {generatedAssets.length > 0 ? (
              <TooltipProvider>
                <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(136px,1fr))] gap-3">
                  {generatedAssets.map((asset) => (
                    <AssetPhotoCard
                      asset={asset}
                      badge="AI 派生"
                      chips={generatedAssetChips(asset)}
                      detail={generatedAssetDetail(asset, assets)}
                      elementId={assetCardElementId(asset.id)}
                      highlighted={highlightedAssetId === asset.id}
                      imageSource={projectAssetImageSource(asset, projectRootPath)}
                      isDeleting={deletingAssetId === asset.id}
                      key={asset.id}
                      onDelete={() => {
                        setDeleteError(null);
                        setDeleteCandidate(asset);
                      }}
                      onPreview={() => setPreviewAsset(asset)}
                    />
                  ))}
                </div>
              </TooltipProvider>
            ) : (
              <div className="mt-3 rounded-md border border-dashed border-border p-4">
                <EmptyLine text="生成后的贴纸、邮票、冰箱贴、小卡片和内容场景会出现在这里。" />
              </div>
            )}
          </div>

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

      <AssetPhotoPreviewDialog
        asset={previewAsset}
        imageSource={
          previewAsset ? projectAssetImageSource(previewAsset, projectRootPath) : ""
        }
        isDeleting={Boolean(previewAsset && deletingAssetId === previewAsset.id)}
        onClose={() => setPreviewAsset(null)}
        onDelete={
          previewAsset
            ? () => {
                setDeleteError(null);
                setDeleteCandidate(previewAsset);
              }
            : undefined
        }
      />

      <DeleteAssetDialog
        asset={deleteCandidate}
        deleteError={deleteError}
        impact={getAssetDeleteImpact(projectDocument, deleteCandidate)}
        isDeleting={Boolean(
          deleteCandidate && deletingAssetId === deleteCandidate.id
        )}
        onClose={() => {
          if (!deletingAssetId) {
            setDeleteCandidate(null);
            setDeleteError(null);
          }
        }}
        onConfirm={() => void handleConfirmDelete()}
      />
    </>
  );
}

function AssetPhotoCard({
  asset,
  badge,
  chips = [],
  detail,
  elementId,
  highlighted = false,
  imageSource,
  isDeleting,
  onDelete,
  onPreview,
}: {
  asset: Asset;
  badge: string;
  chips?: string[];
  detail?: string;
  elementId: string;
  highlighted?: boolean;
  imageSource: string;
  isDeleting: boolean;
  onDelete: () => void;
  onPreview: () => void;
}) {
  const title = fieldText(asset.title) || assetTypeLabels[asset.type];
  const cardDetail = detail ?? assetDetailText(asset);

  return (
    <article
      className={cn(
        "group/photo relative grid min-w-0 overflow-hidden rounded-md border bg-background transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-sm focus-within:ring-2 focus-within:ring-ring/30",
        highlighted
          ? "border-primary shadow-[0_0_0_3px_rgba(20,121,111,0.18)]"
          : "border-border"
      )}
      id={elementId}
    >
      <button
        aria-label={`查看大图：${title}`}
        className="grid min-w-0 text-left outline-none"
        type="button"
        onClick={onPreview}
      >
        <span className="relative block aspect-[4/3] overflow-hidden bg-muted">
          <AssetPhotoImage
            alt={title}
            className="h-full w-full object-contain transition duration-300 group-hover/photo:brightness-[0.98]"
            src={imageSource}
          />
          <span className="absolute bottom-2 left-2 rounded-sm bg-black/65 px-1.5 py-0.5 text-[0.625rem] font-medium text-white">
            {badge}
          </span>
        </span>
        <span className="grid min-w-0 gap-1 p-2.5">
          <span className="truncate text-xs font-semibold text-foreground">
            {title}
          </span>
          <span className="line-clamp-2 text-[0.7rem] leading-4 text-muted-foreground">
            {cardDetail}
          </span>
          {chips.length > 0 ? (
            <span className="flex min-w-0 flex-wrap gap-1 pt-1">
              {chips.slice(0, 3).map((chip) => (
                <span
                  className="rounded-sm bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground"
                  key={chip}
                >
                  {chip}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      </button>

      <div className="absolute right-2 top-2 z-20 opacity-0 transition group-hover/photo:opacity-100 group-focus-within/photo:opacity-100">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              aria-label={`删除素材：${title}`}
              className="bg-card/90 shadow-sm backdrop-blur hover:bg-card"
              disabled={isDeleting}
              size="icon-sm"
              type="button"
              variant="destructive"
              onClick={onDelete}
            >
              {isDeleting ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 aria-hidden="true" />
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent sideOffset={6}>删除素材</TooltipContent>
        </Tooltip>
      </div>
    </article>
  );
}

function AssetPhotoPreviewDialog({
  asset,
  imageSource,
  isDeleting,
  onClose,
  onDelete,
}: {
  asset: Asset | null;
  imageSource: string;
  isDeleting: boolean;
  onClose: () => void;
  onDelete?: () => void;
}) {
  useEffect(() => {
    if (!asset) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [asset, onClose]);

  if (!asset) {
    return null;
  }

  const title = fieldText(asset.title) || assetTypeLabels[asset.type];
  const tags = arrayFieldValues(asset.tags);
  const suggestedUses = arrayFieldValues(asset.suggestedUses);
  const capabilities = asset.capabilities ?? [];
  const sourceLabels =
    asset.origin === "ai"
      ? [generatedAssetOriginText(asset)]
      : ["用户导入的真实素材"];

  return (
    <div
      aria-labelledby="asset-photo-preview-title"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-6"
      role="dialog"
      onMouseDown={onClose}
    >
      <div
        className="grid max-h-[calc(100vh-48px)] w-full max-w-5xl grid-cols-[minmax(0,1fr)_300px] overflow-hidden rounded-md bg-card shadow-xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="grid min-h-0 place-items-center bg-muted p-4">
          {imageSource ? (
            <img
              alt={title}
              className="max-h-[calc(100vh-96px)] max-w-full object-contain"
              decoding="async"
              draggable={false}
              src={imageSource}
            />
          ) : (
            <div className="grid h-[420px] w-full place-items-center">
              <Image className="size-10 text-muted-foreground" aria-hidden="true" />
            </div>
          )}
        </div>

        <aside className="grid min-h-0 content-start gap-4 overflow-y-auto border-l border-border p-4">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="grid min-w-0 gap-2">
              <span className="w-fit rounded-sm bg-muted px-2 py-1 text-xs font-medium text-foreground">
                {assetTypeLabels[asset.type]}
              </span>
              <h3
                className="m-0 text-lg font-semibold tracking-normal"
                id="asset-photo-preview-title"
              >
                {title}
              </h3>
            </div>
            <Button
              aria-label="关闭大图预览"
              size="icon-sm"
              type="button"
              variant="ghost"
              onClick={onClose}
            >
              <X aria-hidden="true" />
            </Button>
          </div>

          <p className="m-0 text-sm leading-6 text-muted-foreground">
            {assetDetailText(asset)}
          </p>

          <PhotoPreviewMeta label="标签" values={tags} />
          <PhotoPreviewMeta
            label="来源"
            values={sourceLabels}
          />
          <PhotoPreviewMeta
            label="建议用途"
            values={suggestedUses.map((use) => assetUseLabels[use])}
          />
          <PhotoPreviewMeta
            label="生成能力"
            values={capabilities.map((capability) => assetCapabilityLabels[capability])}
          />

          {onDelete ? (
            <div className="border-t border-border pt-4">
              <Button
                className="w-full"
                disabled={isDeleting}
                type="button"
                variant="destructive"
                onClick={onDelete}
              >
                {isDeleting ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 aria-hidden="true" />
                )}
                删除素材
              </Button>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function DeleteAssetDialog({
  asset,
  deleteError,
  impact,
  isDeleting,
  onClose,
  onConfirm,
}: {
  asset: Asset | null;
  deleteError: string | null;
  impact: AssetDeleteImpact;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const title = asset
    ? fieldText(asset.title) || assetTypeLabels[asset.type]
    : "素材";

  return (
    <Dialog
      open={Boolean(asset)}
      onOpenChange={(open) => !open && !isDeleting && onClose()}
    >
      <DialogContent className="max-w-[460px] gap-5">
        <DialogHeader className="gap-2">
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="size-4" aria-hidden="true" />
            <DialogTitle className="text-base">删除素材</DialogTitle>
          </div>
          <DialogDescription>
            删除后不可撤销，项目会自动清理这个素材的引用和本地文件。
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 text-sm">
          <div className="rounded-md border border-border bg-muted/30 p-3">
            <p className="m-0 truncate font-semibold text-foreground">{title}</p>
            <p className="m-0 mt-1 break-all text-xs leading-5 text-muted-foreground">
              {impact.filePath ? `本地文件：${impact.filePath}` : "没有本地文件"}
            </p>
          </div>

          <dl className="grid gap-2 text-xs text-muted-foreground">
            <div className="flex justify-between gap-3">
              <dt>影响页面</dt>
              <dd className="m-0 text-foreground">
                {impact.referencedPages.length} 页
              </dd>
            </div>
            {impact.referencedPages.length > 0 ? (
              <div className="grid gap-1">
                <dt>会解绑</dt>
                <dd className="m-0 text-foreground">
                  {impact.referencedPages
                    .slice(0, 3)
                    .map((page) => fieldText(page.title) || page.id)
                    .join("、")}
                  {impact.referencedPages.length > 3 ? " 等页面" : ""}
                </dd>
              </div>
            ) : null}
          </dl>

          <div className="grid gap-1.5 rounded-md bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
            {impact.cleanupItems.map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>

          {deleteError ? (
            <p className="m-0 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
              {deleteError}
            </p>
          ) : null}
        </div>

        <DialogFooter>
          <Button
            disabled={isDeleting}
            type="button"
            variant="outline"
            onClick={onClose}
          >
            取消
          </Button>
          <Button
            disabled={isDeleting}
            type="button"
            variant="destructive"
            onClick={onConfirm}
          >
            {isDeleting ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 aria-hidden="true" />
            )}
            永久删除
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type AssetDeleteImpact = {
  cleanupItems: string[];
  filePath: string;
  referencedPages: Page[];
};

function getAssetDeleteImpact(
  projectDocument: NepalProjectDocument | null,
  asset: Asset | null
): AssetDeleteImpact {
  if (!asset) {
    return {
      cleanupItems: [],
      filePath: "",
      referencedPages: [],
    };
  }

  const referencedPages =
    projectDocument?.pages.filter((page) =>
      collectPageAssetRefs(page).some(
        (ref) => ref.source === "project" && ref.assetId === asset.id
      )
    ) ?? [];
  const cleanupItems = [
    "从 project.json.assets 移除素材记录",
    referencedPages.length > 0
      ? "从页面槽位、皮肤覆盖和字段来源中解绑"
      : "清理字段来源中的素材痕迹",
    "删除 notes 中包含该素材 ID 或文件路径的行",
    asset.file?.path ? "删除项目内受控素材文件和空目录" : "没有素材文件需要删除",
  ];

  if (asset.id.startsWith("library-")) {
    cleanupItems.push("解除全局素材库与当前记忆书的关联");
  }

  return {
    cleanupItems,
    filePath: asset.file?.path ?? "",
    referencedPages,
  };
}

function PhotoPreviewMeta({
  label,
  values,
}: {
  label: string;
  values: string[];
}) {
  if (values.length === 0) {
    return null;
  }

  return (
    <div className="grid gap-2">
      <span className="text-xs font-medium text-foreground">{label}</span>
      <div className="flex flex-wrap gap-1.5">
        {values.map((value) => (
          <span
            className="inline-flex h-6 items-center rounded-sm bg-muted/70 px-2 text-[12px] leading-none text-foreground/75"
            key={value}
          >
            {value}
          </span>
        ))}
      </div>
    </div>
  );
}

function AssetPhotoImage({
  alt,
  className,
  src,
}: {
  alt: string;
  className: string;
  src: string;
}) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  return (
    <>
      {hasError || !src ? (
        <span className="absolute inset-0 grid place-items-center bg-muted">
          <Image className="size-6 text-muted-foreground" aria-hidden="true" />
        </span>
      ) : (
        <img
          alt={alt}
          className={className}
          decoding="async"
          draggable={false}
          src={src}
          onError={() => setHasError(true)}
        />
      )}
    </>
  );
}

function AssetCopyReviewDialog({
  items,
  onOpenChange,
  open,
  projectDocument,
  writeProjectDocument,
}: {
  items: AssetReviewItem[];
  onOpenChange: (open: boolean) => void;
  open: boolean;
  projectDocument: NepalProjectDocument | null;
  writeProjectDocument: (document: NepalProjectDocument) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) {
      return;
    }

    setDrafts(
      Object.fromEntries(items.map((item) => [item.id, item.value]))
    );
  }, [items, open]);

  function handleConfirmAll() {
    if (!projectDocument || items.length === 0) {
      return;
    }

    const itemsByAssetId = new Map<string, AssetReviewItem[]>();

    items.forEach((item) => {
      itemsByAssetId.set(item.assetId, [
        ...(itemsByAssetId.get(item.assetId) ?? []),
        item,
      ]);
    });

    const now = new Date().toISOString();
    const nextAssets = projectDocument.assets.map((asset) => {
      const assetItems = itemsByAssetId.get(asset.id);

      if (!assetItems) {
        return asset;
      }

      return assetItems.reduce(
        (currentAsset, item) =>
          confirmAssetField(
            currentAsset,
            item.fieldKey,
            drafts[item.id] ?? item.value
          ),
        {
          ...asset,
          updatedAt: now,
        }
      );
    });

    writeProjectDocument({
      ...projectDocument,
      assets: nextAssets,
      updatedAt: now,
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="grid max-h-[min(820px,calc(100vh-48px))] max-w-[860px] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0">
        <DialogHeader className="gap-2 border-b border-border px-6 py-5 pr-12">
          <div className="flex min-w-0 items-start justify-between gap-4">
            <div className="grid min-w-0 gap-2">
              <DialogTitle className="text-lg">确认素材文案</DialogTitle>
              <DialogDescription>
                逐条检查 AI 整理的素材字段；需要修改就直接改，保存后这些字段会标记为已确认。
              </DialogDescription>
            </div>
            <Badge className="mt-0.5 shrink-0" variant="outline">
              {items.length} 条
            </Badge>
          </div>
        </DialogHeader>

        {items.length > 0 ? (
          <div className="grid min-h-0 content-start gap-3 overflow-y-auto px-6 py-4">
            {items.map((item) => (
              <label
                className="grid gap-2 rounded-md border border-border bg-card p-3 shadow-sm"
                key={item.id}
              >
                <span className="flex min-w-0 items-center justify-between gap-3 text-xs">
                  <span className="truncate font-semibold text-foreground">
                    {item.assetLabel}
                  </span>
                  <span className="shrink-0 rounded-sm bg-background px-2 py-1 text-muted-foreground">
                    {item.fieldLabel}
                  </span>
                </span>
                <Textarea
                  className="bg-background leading-6"
                  rows={reviewTextareaRows(item.fieldKey)}
                  value={drafts[item.id] ?? item.value}
                  onChange={(event) =>
                    setDrafts((currentDrafts) => ({
                      ...currentDrafts,
                      [item.id]: event.target.value,
                    }))
                  }
                />
              </label>
            ))}
          </div>
        ) : (
          <p className="m-6 rounded-md border border-border bg-muted/30 px-3 py-4 text-sm text-muted-foreground">
            当前没有需要确认的素材文案。
          </p>
        )}

        <DialogFooter className="border-t border-border bg-card/95 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            取消
          </Button>
          <Button
            disabled={!projectDocument || items.length === 0}
            type="button"
            onClick={handleConfirmAll}
          >
            <ShieldCheck aria-hidden="true" />
            保存并确认 {items.length} 条
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
