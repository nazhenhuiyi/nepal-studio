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
  EmptyLine,
  PanelHeader,
  SimpleActionPanel,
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
  getMemoryEvidenceAssets,
  getReadinessItems,
  type ReadinessItem,
} from "@/components/workbench/workbench-metrics";
import {
  assetCardChips,
  assetCardElementId,
  assetDetailText,
  generatedAssetChips,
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
  readinessItems,
  validation,
}: {
  firstGap: ReadinessItem | null;
  projectContext: CurrentProjectContext | null;
  projectDocument: NepalProjectDocument | null;
  projectNotes: ProjectNotes;
  readinessItems: ReadinessItem[];
  validation: ProjectValidation | null;
}) {
  const reviewCount = countReviewFields(validation);
  const missingSlotCount = countValidationItems(validation, "missingSlots");
  const missingAssetCount = countValidationItems(validation, "missingAssets");
  const semanticWarningCount = countSemanticQualityWarnings(validation);

  return (
    <>
      <NextStepPanel
        firstGap={firstGap}
        missingAssetCount={missingAssetCount}
        missingSlotCount={missingSlotCount}
        pageCount={projectDocument?.pages.length ?? 0}
        readinessItems={readinessItems}
        reviewCount={reviewCount}
        semanticWarningCount={semanticWarningCount}
      />

      <BriefPanel
        projectContext={projectContext}
        projectNotes={projectNotes}
      />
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
  const assetReviewItems = getAssetReviewItems(assets);
  const isBusy = isRunning || isSavingAttachments;

  return (
    <section className="rounded-lg border border-border bg-card px-4 py-3.5">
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

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="grid min-w-0 gap-1">
          <p className="m-0 flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Images className="size-3.5" aria-hidden="true" />
            素材下一步
          </p>
          <h3 className="m-0 text-base font-semibold tracking-normal">
            {nextStep.title}
          </h3>
          <p className="m-0 text-xs leading-5 text-muted-foreground">
            {nextStep.prompt}
          </p>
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
  readinessItems,
  reviewCount,
  semanticWarningCount,
}: {
  firstGap: ReadinessItem | null;
  missingAssetCount: number;
  missingSlotCount: number;
  pageCount: number;
  readinessItems: ReadinessItem[];
  reviewCount: number;
  semanticWarningCount: number;
}) {
  const completeStep = getCompleteMemoryStep({
    missingAssetCount,
    missingSlotCount,
    pageCount,
    reviewCount,
    semanticWarningCount,
  });
  const pendingItems = readinessItems.filter((item) => !item.ready);
  const readyCount = readinessItems.length - pendingItems.length;
  const visiblePendingItems = pendingItems.slice(0, 2);
  const hiddenPendingCount = Math.max(
    0,
    pendingItems.length - visiblePendingItems.length
  );
  const issueItems = [
    { label: "待确认", value: reviewCount },
    { label: "缺机关", value: missingSlotCount },
    { label: "素材引用", value: missingAssetCount },
    { label: "质检", value: semanticWarningCount },
  ].filter((item) => item.value > 0);
  const visibleIssueItems = issueItems.slice(0, 2);
  const showStatusSummary =
    readinessItems.length > 0 || visibleIssueItems.length > 0;

  return (
    <section className="rounded-lg border border-border bg-card px-4 py-3.5">
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="grid min-w-0 gap-1">
          <p className="m-0 flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Target className="size-3.5" aria-hidden="true" />
            现在最该做
          </p>
          {firstGap ? (
            <>
              <h3 className="m-0 text-base font-semibold tracking-normal">
                补充：{firstGap.label}
              </h3>
              <p className="m-0 text-xs leading-5 text-muted-foreground">
                {firstGap.prompt}
              </p>
            </>
          ) : (
            <>
              <h3 className="m-0 text-base font-semibold tracking-normal">
                {completeStep.title}
              </h3>
              <p className="m-0 text-xs leading-5 text-muted-foreground">
                {completeStep.body}
              </p>
            </>
          )}
        </div>

        {showStatusSummary ? (
          <div className="flex max-w-full flex-wrap items-center gap-2 text-xs lg:max-w-[420px] lg:justify-end">
            {readinessItems.length > 0 ? (
              <span className="rounded-md border border-border bg-muted/35 px-2.5 py-1 font-medium text-foreground">
                {readyCount}/{readinessItems.length} 就绪
              </span>
            ) : null}
            {visiblePendingItems.map((item) => (
              <span
                className="rounded-md border border-border bg-background px-2.5 py-1 text-muted-foreground"
                key={item.id}
              >
                待补 {item.label}
              </span>
            ))}
            {hiddenPendingCount > 0 ? (
              <span className="rounded-md border border-border bg-background px-2.5 py-1 text-muted-foreground">
                另 {hiddenPendingCount} 项
              </span>
            ) : null}
            {visibleIssueItems.map((item) => (
              <span
                className="rounded-md border border-amber-300/60 bg-amber-50 px-2.5 py-1 font-medium text-amber-900"
                key={item.label}
              >
                {item.label} {item.value}
              </span>
            ))}
          </div>
        ) : null}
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
    description: "黑白漫画样张",
    id: "birthday-comic",
    label: "四格漫画",
    outputCapability: "comic-panel",
    requiresImage: true,
    userRequest:
      "把项目图片或参考图生成黑白四格漫画样张：默认 2x2 四宫格、粗黑马克笔线、白底、外框重复小图案、背景只保留符号化线描，不写可读文字。",
  },
  {
    description: "胶片内芯画面",
    id: "birthday-slide-portrait",
    label: "彩绘头像图",
    outputCapability: "photo-card",
    requiresImage: true,
    userRequest:
      "把项目图片或参考图生成胶片开窗里的彩色手绘头像图：只生成中间那张近景头像画，不生成外层白色胶片框、手指、桌面或真实拍摄背景；用彩色铅笔和细马克笔线、淡彩晕染、爱心星星小贴纸和闪粉笔触，不写可读品牌、编号、姓名或日期。",
  },
  {
    description: "潦草蜡笔速写",
    id: "birthday-clumsy-doodle",
    label: "搞笑涂鸦",
    outputCapability: "photo-card",
    requiresImage: true,
    userRequest:
      "把项目图片或参考图改成笨拙搞笑涂鸦风插画：像平价马克笔和蜡笔随手画的潦草速写，线条杂乱、透视歪扭、比例不协调、五官滑稽夸张，背景按照片简化成漫画符号，保留涂色不均、涂出边界和明显笔触，不要写实、精致或专业规整。",
  },
  {
    description: "红金猫咪小框",
    id: "birthday-acrylic-frame",
    label: "生日相框",
    outputCapability: "magnet-card",
    requiresImage: true,
    userRequest:
      "把项目图片或参考图生成手作亚克力生日相框小物，走红金猫咪小框风格：简单竖向浅薄荷灰塑料框、红金马克笔涂鸦、顶部平面手画纸卡、角落小猫配件和中间马克笔头像；只生成相框本身，不生成手掌、桌面、云朵花边外框、巨大蝴蝶结礼盒或精致 3D 产品渲染，不写可读生日文字、姓名或日期。",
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
        badge={isSidebarLayout ? `${generatedVisualAssetCount} 个` : `${generatedVisualAssetCount} 个 AI`}
      />

      <div className={cn("grid", isSidebarLayout ? "mt-3 gap-3" : "mt-4 gap-4")}>
        {isSidebarLayout ? (
          <>
            <p className="m-0 text-xs leading-5 text-muted-foreground">
              生成贴纸、邮票、四格漫画、相框或小卡片，放进下方 AI 素材区。
            </p>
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
          </>
        ) : (
          <div className="grid gap-3 rounded-md border border-border bg-background/65 p-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="grid min-w-0 gap-2">
              <h3 className="m-0 text-base font-semibold tracking-normal">
                AI 派生装饰
              </h3>
              <p className="m-0 max-w-[720px] text-sm leading-6 text-muted-foreground">
                选类型、写描述、加图片；生成贴纸、四格漫画、相框或小卡片后进入下方 AI 生成素材。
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
              <EmptyLine text="先放一张她的照片，页面会更像是送给她的。" />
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
                      chips={generatedAssetChips(asset)}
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
                <EmptyLine text="生成后的贴纸、邮票、冰箱贴、相框、小卡片和内容场景会出现在这里。" />
              </div>
            )}
          </div>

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
  chips = [],
  elementId,
  highlighted = false,
  imageSource,
  isDeleting,
  onDelete,
  onPreview,
}: {
  asset: Asset;
  chips?: string[];
  elementId: string;
  highlighted?: boolean;
  imageSource: string;
  isDeleting: boolean;
  onDelete: () => void;
  onPreview: () => void;
}) {
  const title = fieldText(asset.title) || assetTypeLabels[asset.type];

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
        </span>
        <span className="grid min-w-0 gap-1 p-2.5">
          <span className="truncate text-xs font-semibold text-foreground">
            {title}
          </span>
          {chips.length > 0 ? (
            <span className="flex min-w-0 flex-wrap gap-1 pt-1">
              {chips.slice(0, 2).map((chip) => (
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
      ? "从页面槽位、页面装饰和字段来源中解绑"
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
