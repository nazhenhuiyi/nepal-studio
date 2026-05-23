import { useEffect, useMemo } from "react";
import {
  Images,
  MessageSquareQuote,
  PenLine,
  ShieldCheck,
  Target,
  UserRound,
} from "lucide-react";
import { PageDetailPanel } from "@/components/workbench/PageDetailPanel";
import {
  AssetLine,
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
  assetTypeLabels,
  assetUseLabels,
  countReviewFields,
  countValidationItems,
  fieldText,
  getAssetTypeCounts,
  getAssetUseCounts,
  getMemoryEvidenceAssets,
  getReadinessItems,
  getTargetPageCount,
  getTopTags,
  toneLabels,
  type ReadinessItem,
} from "@/components/workbench/workbench-metrics";
import {
  projectValidationByPageId,
  validateProjectDocument,
} from "@shared/validation/project-document";
import type {
  Asset,
  CurrentProjectContext,
  NepalProjectDocument,
  Page,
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
  validation,
}: {
  assets: Asset[];
  projectDocument: NepalProjectDocument | null;
  validation: ProjectValidation | null;
}) {
  const nextStep = getAssetNextStep(assets, projectDocument, validation);

  return (
    <>
      <SimpleActionPanel
        icon={<Images className="size-3.5" aria-hidden="true" />}
        eyebrow="素材下一步"
        title={nextStep.title}
        body={nextStep.body}
        prompt={nextStep.prompt}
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
          <ReadinessRow key={item.id} item={item} />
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

function getAssetNextStep(
  assets: Asset[],
  projectDocument: NepalProjectDocument | null,
  validation: ProjectValidation | null
) {
  const memoryAssets = getMemoryEvidenceAssets(assets);
  const userAssetCount = assets.filter((asset) => asset.origin === "user").length;
  const missingAssetCount = countValidationItems(validation, "missingAssets");
  const reviewCount = countReviewFields(projectDocument, validation);

  if (assets.length < 5) {
    return {
      title: "补充：真实素材",
      body: `${assets.length}/5 条素材，可包含照片、聊天、票据、地点或文字。`,
      prompt: "先给 3-5 个素材，哪怕不完整也可以。",
    };
  }

  if (userAssetCount === 0) {
    return {
      title: "确认素材来源",
      body: "当前素材还没有明确标记为用户来源。",
      prompt: "确认哪些素材来自用户，哪些只是 AI 的整理或装饰建议。",
    };
  }

  if (memoryAssets.length < 3) {
    return {
      title: "补充：记忆片段",
      body: `${memoryAssets.length}/3 条可引用的真实记忆线索。`,
      prompt: "补一段小事：当时发生了什么、谁在场、为什么你记得？",
    };
  }

  if (missingAssetCount > 0) {
    return {
      title: "处理素材引用异常",
      body: `还有 ${missingAssetCount} 个页面素材引用需要修正。`,
      prompt: "检查页面中缺失或失效的素材引用，换成现有素材或重新绑定。",
    };
  }

  if (reviewCount > 0) {
    return {
      title: "确认素材文案",
      body: `还有 ${reviewCount} 个 AI 整理字段需要确认。`,
      prompt: "逐条确认标题、描述、文字和日期线索是否符合真实记忆。",
    };
  }

  return {
    title: "素材已经够进入编排",
    body: "现在可以重点检查来源、标签和建议用途是否符合真实记忆。",
    prompt: "确认哪些素材来自用户，哪些只是 AI 的整理或装饰建议。",
  };
}
