import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookPlus,
  Check,
  Filter,
  Image,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AssetGenerationPanel } from "@/components/asset-generation/AssetGenerationPanel";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ensureSentMessage } from "@/lib/chatMessages";
import { cn } from "@/lib/utils";
import {
  CHAT_IMAGE_ATTACHMENT_MAX_BYTES,
  LIBRARY_REFERENCE_IMAGE_ATTACHMENT_LIMIT,
} from "@shared/types";
import type {
  ChatImageAttachment,
  ChatMessage,
  ConversationSummary,
  CurrentProjectContext,
  GeneratedLibraryAsset,
  RunProgressEvent,
} from "@shared/types";

type AssetLibraryPageProps = {
  projectContext: CurrentProjectContext | null;
  onProjectAssetAdded: () => void | Promise<void>;
};

const libraryReferenceImageMimeTypes = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

const categoryLabels: Record<GeneratedLibraryAsset["category"], string> = {
  sticker: "贴纸",
  background: "背景",
  texture: "纹理",
  border: "边框",
  mechanism: "机关",
  other: "装饰",
};

type CategoryFilter = "all" | GeneratedLibraryAsset["category"];
type ProjectLinkFilter = "all" | "linked" | "unlinked";
type SortMode = "newest" | "oldest" | "title";

const categoryFilterOptions: Array<{ value: CategoryFilter; label: string }> = [
  { value: "all", label: "全部类型" },
  { value: "sticker", label: categoryLabels.sticker },
  { value: "background", label: categoryLabels.background },
  { value: "texture", label: categoryLabels.texture },
  { value: "border", label: categoryLabels.border },
  { value: "mechanism", label: categoryLabels.mechanism },
  { value: "other", label: categoryLabels.other },
];

const projectLinkFilterOptions: Array<{
  value: ProjectLinkFilter;
  label: string;
}> = [
  { value: "all", label: "全部" },
  { value: "linked", label: "已入书" },
  { value: "unlinked", label: "未入书" },
];

const libraryTagChipClassName =
  "inline-flex h-6 shrink-0 items-center rounded-sm bg-muted/70 px-2 text-[12px] font-normal leading-none text-foreground/75";

export function AssetLibraryPage({
  onProjectAssetAdded,
  projectContext,
}: AssetLibraryPageProps) {
  const [assets, setAssets] = useState<GeneratedLibraryAsset[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null
  );
  const [attachments, setAttachments] = useState<ChatImageAttachment[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [progressEvents, setProgressEvents] = useState<RunProgressEvent[]>([]);
  const [draft, setDraft] = useState("");
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [isSavingAttachments, setIsSavingAttachments] = useState(false);
  const [isRefreshingAssets, setIsRefreshingAssets] = useState(false);
  const [pendingProjectAssetId, setPendingProjectAssetId] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [projectLinkFilter, setProjectLinkFilter] =
    useState<ProjectLinkFilter>("all");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [previewAsset, setPreviewAsset] = useState<GeneratedLibraryAsset | null>(
    null
  );

  const activeProjectId = projectContext?.projectId ?? null;
  const tagOptions = useMemo(() => getTopLibraryTags(assets), [assets]);
  const visibleAssets = useMemo(
    () =>
      getVisibleLibraryAssets(assets, {
        activeProjectId,
        activeTag,
        categoryFilter,
        projectLinkFilter,
        query,
        sortMode,
      }),
    [
      activeProjectId,
      activeTag,
      assets,
      categoryFilter,
      projectLinkFilter,
      query,
      sortMode,
    ]
  );
  const hasActiveFilters =
    query.trim().length > 0 ||
    categoryFilter !== "all" ||
    projectLinkFilter !== "all" ||
    activeTag !== null ||
    sortMode !== "newest";

  useEffect(() => {
    if (!activeProjectId && projectLinkFilter !== "all") {
      setProjectLinkFilter("all");
    }
  }, [activeProjectId, projectLinkFilter]);

  const beginDraftConversation = useCallback(() => {
    const conversationId = createDraftConversationId();

    setActiveConversationId(conversationId);
    setAttachments([]);
    setMessages([]);
    setProgressEvents([]);
    return conversationId;
  }, []);

  const openConversation = useCallback(async (conversationId: string) => {
    const detail = await window.nepalLibrary.loadConversation(conversationId);

    setActiveConversationId(detail.conversation.id);
    setAttachments([]);
    setMessages(detail.messages);
    setDraft("");
    setProgressEvents([]);
  }, []);

  const refreshAssets = useCallback(async () => {
    setAssets(await window.nepalLibrary.listAssets());
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadLibrary() {
      setIsBootstrapping(true);
      setError(null);

      try {
        const [loadedAssets, loadedConversations] = await Promise.all([
          window.nepalLibrary.listAssets(),
          window.nepalLibrary.listConversations(),
        ]);

        if (!isMounted) {
          return;
        }

        setAssets(loadedAssets);
        setConversations(loadedConversations);

        if (loadedConversations[0]) {
          await openConversation(loadedConversations[0].id);
        } else {
          beginDraftConversation();
        }
      } catch (loadError) {
        if (isMounted) {
          setError(formatError(loadError, "素材库加载失败。"));
          beginDraftConversation();
        }
      } finally {
        if (isMounted) {
          setIsBootstrapping(false);
        }
      }
    }

    void loadLibrary();

    return () => {
      isMounted = false;
    };
  }, [beginDraftConversation, openConversation]);

  async function handleNewConversation() {
    if (isRunning) {
      return;
    }

    beginDraftConversation();
    setDraft("");
  }

  async function handleSelectConversation(conversationId: string) {
    if (isRunning) {
      return;
    }

    try {
      await openConversation(conversationId);
    } catch (selectError) {
      setError(formatError(selectError, "打开素材库对话失败。"));
    }
  }

  async function handleAddAttachments(files: File[]) {
    if (isRunning || isSavingAttachments || files.length === 0) {
      return;
    }

    setIsSavingAttachments(true);
    setError(null);

    try {
      const remainingSlots = LIBRARY_REFERENCE_IMAGE_ATTACHMENT_LIMIT - attachments.length;

      if (remainingSlots <= 0) {
        throw new Error(`每轮最多上传 ${LIBRARY_REFERENCE_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
      }

      const selectedFiles = files.slice(0, remainingSlots);
      const unsupportedFile = selectedFiles.find(
        (file) =>
          !libraryReferenceImageMimeTypes.some((mimeType) => mimeType === file.type)
      );

      if (unsupportedFile) {
        throw new Error("素材生成参考图只支持 png、jpg 和 webp。");
      }

      const oversizedFile = selectedFiles.find(
        (file) => file.size > CHAT_IMAGE_ATTACHMENT_MAX_BYTES
      );

      if (oversizedFile) {
        throw new Error(
          `单张图片不能超过 ${Math.round(CHAT_IMAGE_ATTACHMENT_MAX_BYTES / 1024 / 1024)}MB。`
        );
      }

      const result = await window.nepalLibrary.saveImageAttachments(
        await Promise.all(
          selectedFiles.map(async (file) => ({
            name: file.name || "image.png",
            mimeType: file.type,
            size: file.size,
            content: await file.arrayBuffer(),
          }))
        )
      );

      setAttachments((currentAttachments) =>
        [...currentAttachments, ...result.attachments].slice(
          0,
          LIBRARY_REFERENCE_IMAGE_ATTACHMENT_LIMIT
        )
      );
    } catch (attachmentError) {
      setError(formatError(attachmentError, "参考图添加失败。"));
    } finally {
      setIsSavingAttachments(false);
    }
  }

  async function handleSend() {
    const trimmedDraft =
      draft.trim() ||
      (attachments.length > 0 ? "请参考我上传的图片生成装饰素材。" : "");

    if (!trimmedDraft || isRunning || isSavingAttachments) {
      return;
    }

    const existingConversationId = activeConversationId;
    const conversationId = existingConversationId ?? beginDraftConversation();
    const sentAttachments = attachments;
    const optimisticMessage: ChatMessage = {
      id: `optimistic-${Date.now()}`,
      role: "user",
      content: trimmedDraft,
      createdAt: new Date().toISOString(),
      conversationId,
      ...(sentAttachments.length ? { attachments: sentAttachments } : {}),
      contextTags: [
        {
          type: "environment_context",
          label: "发送上下文",
          content: "workspace: 全局素材库\nselected_paths: library/library.json",
        },
      ],
    };

    setActiveConversationId(conversationId);
    setMessages((currentMessages) =>
      existingConversationId && existingConversationId === activeConversationId
        ? [...currentMessages, optimisticMessage]
        : [optimisticMessage]
    );
    setDraft("");
    setAttachments([]);
    setProgressEvents([]);
    setIsRunning(true);
    setError(null);

    try {
      const result = await window.nepalLibrary.runTurn(
        {
          conversationId,
          userRequest: trimmedDraft,
          attachments: stripAttachmentPreviewUrls(sentAttachments),
        },
        (event) => {
          setProgressEvents((currentEvents) =>
            mergeProgressEvent(currentEvents, event)
          );
        }
      );

      setAssets(result.assets);
      setConversations(result.conversations);
      setActiveConversationId(result.conversation.id);
      setMessages(ensureSentMessage(result.messages, optimisticMessage));
    } catch (sendError) {
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `error-${Date.now()}`,
          role: "assistant",
          content: formatError(sendError, "素材生成失败。"),
          createdAt: new Date().toISOString(),
          conversationId,
        },
      ]);
    } finally {
      setIsRunning(false);
      setProgressEvents([]);
      await refreshAssets().catch(() => undefined);
    }
  }

  async function handleAddToProject(asset: GeneratedLibraryAsset) {
    if (!activeProjectId || pendingProjectAssetId) {
      return;
    }

    setPendingProjectAssetId(asset.id);
    setError(null);

    try {
      const result = await window.nepalLibrary.addAssetToProject(
        activeProjectId,
        asset.id
      );

      setAssets((currentAssets) =>
        currentAssets.map((currentAsset) =>
          currentAsset.id === result.libraryAsset.id
            ? result.libraryAsset
            : currentAsset
        )
      );
      await onProjectAssetAdded();
    } catch (addError) {
      setError(formatError(addError, "加入当前记忆书失败。"));
    } finally {
      setPendingProjectAssetId(null);
    }
  }

  async function handleRefreshAssets() {
    if (isRefreshingAssets) {
      return;
    }

    setIsRefreshingAssets(true);
    setError(null);

    try {
      await refreshAssets();
    } catch (refreshError) {
      setError(formatError(refreshError, "素材库刷新失败。"));
    } finally {
      setIsRefreshingAssets(false);
    }
  }

  function handleClearFilters() {
    setQuery("");
    setCategoryFilter("all");
    setProjectLinkFilter("all");
    setActiveTag(null);
    setSortMode("newest");
  }

  return (
    <section className="grid min-h-0 grid-cols-[minmax(0,1fr)_400px] overflow-hidden">
      <div className="min-h-0 overflow-y-auto bg-background">
        <div className="grid min-h-full content-start">
          <LibraryToolbar
            activeProjectId={activeProjectId}
            activeTag={activeTag}
            assetCount={visibleAssets.length}
            categoryFilter={categoryFilter}
            error={error}
            hasActiveFilters={hasActiveFilters}
            isRefreshing={isRefreshingAssets}
            isRunning={isRunning}
            projectLinkFilter={projectLinkFilter}
            query={query}
            sortMode={sortMode}
            tagOptions={tagOptions}
            totalAssetCount={assets.length}
            onActiveTagChange={setActiveTag}
            onCategoryFilterChange={setCategoryFilter}
            onClearFilters={handleClearFilters}
            onProjectLinkFilterChange={setProjectLinkFilter}
            onQueryChange={setQuery}
            onRefresh={() => void handleRefreshAssets()}
            onSortModeChange={setSortMode}
          />

          <div className="p-6">
            {assets.length > 0 ? (
              visibleAssets.length > 0 ? (
                <TooltipProvider>
                  <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
                    {visibleAssets.map((asset) => (
                      <LibraryAssetCard
                        asset={asset}
                        isAdding={pendingProjectAssetId === asset.id}
                        isLinkedToCurrentProject={Boolean(
                          activeProjectId &&
                            asset.linkedProjectIds?.includes(activeProjectId)
                        )}
                        isProjectAvailable={Boolean(activeProjectId)}
                        key={asset.id}
                        onAddToProject={() => void handleAddToProject(asset)}
                        onPreview={() => setPreviewAsset(asset)}
                      />
                    ))}
                  </div>
                </TooltipProvider>
              ) : (
                <LibraryNoResults onClearFilters={handleClearFilters} />
              )
            ) : (
              <LibraryEmptyState />
            )}
          </div>
        </div>
      </div>

      <LibraryAssetPreviewDialog
        asset={previewAsset}
        onClose={() => setPreviewAsset(null)}
      />

      <AssetGenerationPanel
        activeConversationId={activeConversationId}
        acceptedImageMimeTypes={libraryReferenceImageMimeTypes}
        allowProjectAssetAttachments={false}
        attachments={attachments}
        composerFooterHint="可上传参考图提取风格、配色或元素，生成结果会保存到全局素材库。"
        composerPlaceholder="描述你想要的装饰素材，或上传参考图..."
        conversations={conversations}
        draft={draft}
        isAvailable
        isBootstrapping={isBootstrapping}
        isRunning={isRunning}
        isSavingAttachments={isSavingAttachments}
        messages={messages}
        progressEvents={progressEvents}
        projectContext={projectContext}
        showCodexJsonlButton={false}
        title="素材生成"
        onAddAttachments={(files) => void handleAddAttachments(files)}
        onDraftChange={setDraft}
        onNewConversation={() => void handleNewConversation()}
        onOpenCodexJsonl={() => undefined}
        onRemoveAttachment={(attachmentId) =>
          setAttachments((currentAttachments) =>
            currentAttachments.filter(
              (attachment) => attachment.id !== attachmentId
            )
          )
        }
        onSelectConversation={(conversationId) =>
          void handleSelectConversation(conversationId)
        }
        onSend={() => void handleSend()}
      />
    </section>
  );
}

function LibraryToolbar({
  activeProjectId,
  activeTag,
  assetCount,
  categoryFilter,
  error,
  hasActiveFilters,
  isRefreshing,
  isRunning,
  projectLinkFilter,
  query,
  sortMode,
  tagOptions,
  onActiveTagChange,
  onCategoryFilterChange,
  onClearFilters,
  onProjectLinkFilterChange,
  onQueryChange,
  onRefresh,
  onSortModeChange,
  totalAssetCount,
}: {
  activeProjectId: string | null;
  activeTag: string | null;
  assetCount: number;
  categoryFilter: CategoryFilter;
  error: string | null;
  hasActiveFilters: boolean;
  isRefreshing: boolean;
  isRunning: boolean;
  projectLinkFilter: ProjectLinkFilter;
  query: string;
  sortMode: SortMode;
  tagOptions: string[];
  onActiveTagChange: (tag: string | null) => void;
  onCategoryFilterChange: (filter: CategoryFilter) => void;
  onClearFilters: () => void;
  onProjectLinkFilterChange: (filter: ProjectLinkFilter) => void;
  onQueryChange: (query: string) => void;
  onRefresh: () => void;
  onSortModeChange: (sortMode: SortMode) => void;
  totalAssetCount: number;
}) {
  return (
    <header className="sticky top-0 z-30 grid gap-2.5 border-b border-border bg-background px-6 py-3 shadow-sm">
      <div className="flex min-w-0 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-md border border-border bg-card">
            <Sparkles className="size-4 text-primary" aria-hidden="true" />
          </span>
          <div className="flex min-w-0 items-center gap-2">
            <h2 className="m-0 text-lg font-semibold tracking-normal">
              装饰视觉素材
            </h2>
            <span className="truncate text-[13px] text-muted-foreground">
              全局素材库
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Badge variant="outline">
            {assetCount === totalAssetCount
              ? `${totalAssetCount} 个素材`
              : `${assetCount}/${totalAssetCount} 个素材`}
          </Badge>
          <Button
            size="sm"
            type="button"
            variant="outline"
            disabled={isRefreshing}
            onClick={onRefresh}
          >
            <RefreshCw
              className={isRefreshing ? "animate-spin" : undefined}
              aria-hidden="true"
            />
            刷新
          </Button>
        </div>
      </div>

      {isRunning ? (
        <p className="m-0 flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          <Loader2 className="size-3 animate-spin" aria-hidden="true" />
          正在生成素材
        </p>
      ) : null}

      {error ? (
        <p className="m-0 flex items-start gap-2 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
          <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}

      {totalAssetCount > 0 ? (
        <div className="grid gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <label className="relative block min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                aria-label="搜索素材"
                className="h-8 w-full rounded-md border border-input bg-card pl-8 pr-3 text-sm outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                placeholder="搜索标题、标签、描述或 prompt"
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
              />
            </label>

            <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
              <Filter className="size-3.5" aria-hidden="true" />
              <select
                aria-label="排序"
                className="h-8 rounded-md border border-input bg-card px-2 text-xs text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/20"
                value={sortMode}
                onChange={(event) =>
                  onSortModeChange(event.target.value as SortMode)
                }
              >
                <option value="newest">最新优先</option>
                <option value="oldest">最早优先</option>
                <option value="title">标题 A-Z</option>
              </select>
            </label>

            {hasActiveFilters ? (
              <Button
                size="sm"
                type="button"
                variant="ghost"
                onClick={onClearFilters}
              >
                <X aria-hidden="true" />
                清除
              </Button>
            ) : null}
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <SegmentedFilter
              options={categoryFilterOptions}
              value={categoryFilter}
              onChange={onCategoryFilterChange}
            />

            <SegmentedFilter
              disabled={!activeProjectId}
              disabledLabel="打开一本记忆书后可按加入状态筛选"
              options={projectLinkFilterOptions}
              value={projectLinkFilter}
              onChange={onProjectLinkFilterChange}
            />
          </div>

          {tagOptions.length > 0 ? (
            <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
              <span className="inline-flex shrink-0 items-center gap-1 text-[13px] text-muted-foreground">
                <Tag className="size-3" aria-hidden="true" />
                标签
              </span>
              <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto pb-0.5">
                {tagOptions.map((tag) => (
                  <button
                    aria-pressed={activeTag === tag}
                    className={cn(
                      libraryTagChipClassName,
                      "border border-transparent transition hover:bg-muted hover:text-foreground",
                      activeTag === tag &&
                        "border-primary/30 bg-primary/10 text-primary"
                    )}
                    key={tag}
                    type="button"
                    onClick={() =>
                      onActiveTagChange(activeTag === tag ? null : tag)
                    }
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </header>
  );
}
function SegmentedFilter<TValue extends string>({
  disabled = false,
  disabledLabel,
  options,
  value,
  onChange,
}: {
  disabled?: boolean;
  disabledLabel?: string;
  options: Array<{ value: TValue; label: string }>;
  value: TValue;
  onChange: (value: TValue) => void;
}) {
  return (
    <div
      aria-label={disabled ? disabledLabel : undefined}
      className="inline-flex flex-wrap gap-1 rounded-md border border-border bg-muted/40 p-0.5"
      title={disabled ? disabledLabel : undefined}
    >
      {options.map((option) => (
        <button
          aria-pressed={value === option.value}
          className="h-6 rounded-sm px-2 text-xs text-muted-foreground transition hover:bg-background hover:text-foreground disabled:pointer-events-none disabled:opacity-40 aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
          disabled={disabled}
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function LibraryAssetCard({
  asset,
  isAdding,
  isLinkedToCurrentProject,
  isProjectAvailable,
  onAddToProject,
  onPreview,
}: {
  asset: GeneratedLibraryAsset;
  isAdding: boolean;
  isLinkedToCurrentProject: boolean;
  isProjectAvailable: boolean;
  onAddToProject: () => void;
  onPreview: () => void;
}) {
  const addLabel = isLinkedToCurrentProject
    ? "已加入当前书"
    : isAdding
      ? "正在加入当前书"
      : isProjectAvailable
        ? "加入当前书"
        : "先打开一本记忆书";

  return (
    <article className="group/library-asset relative min-w-0 overflow-hidden rounded-md border border-border bg-card shadow-sm transition hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md focus-within:border-primary/30">
      <div className="relative">
        <button
          aria-label={`查看大图：${asset.title}`}
          className="relative block aspect-square w-full min-w-0 cursor-zoom-in overflow-hidden bg-muted text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          type="button"
          onClick={onPreview}
        >
          {asset.url ? (
            <LibraryAssetImage
              alt={asset.title}
              imageClassName="h-full w-full object-cover transition duration-300 group-hover/library-asset:scale-[1.03]"
              src={asset.url}
            />
          ) : (
            <div className="grid h-full place-items-center">
              <Image
                className="size-6 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
          )}

          <div className="absolute inset-x-0 bottom-0 z-10 grid gap-1 bg-gradient-to-t from-black/70 via-black/35 to-transparent p-3 pt-10 text-white">
            <h3 className="m-0 truncate text-sm font-semibold tracking-normal">
              {asset.title}
            </h3>
            <span className="w-fit rounded-sm bg-white/85 px-1.5 py-0.5 text-[0.625rem] font-medium text-foreground">
              {categoryLabels[asset.category]}
            </span>
          </div>

          <div className="pointer-events-none absolute inset-0 z-10 grid content-end gap-2 overflow-hidden bg-card/95 p-3 opacity-0 backdrop-blur-sm transition duration-200 group-hover/library-asset:opacity-100 group-focus-within/library-asset:opacity-100">
            <p className="m-0 line-clamp-3 text-xs leading-5 text-foreground/80">
              {asset.description || "装饰素材"}
            </p>

            <div className="flex min-w-0 flex-wrap gap-1">
              {(asset.tags.length > 0 ? asset.tags.slice(0, 4) : ["装饰"]).map(
                (tag) => (
                  <span
                    key={tag}
                    className={libraryTagChipClassName}
                  >
                    {tag}
                  </span>
                )
              )}
            </div>
          </div>
        </button>

        <div className="absolute right-2 top-2 z-20">
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">
                <Button
                  aria-label={addLabel}
                  className="bg-card/90 shadow-sm backdrop-blur hover:bg-card"
                  size="icon-sm"
                  type="button"
                  variant={isLinkedToCurrentProject ? "secondary" : "outline"}
                  disabled={
                    !isProjectAvailable || isAdding || isLinkedToCurrentProject
                  }
                  onClick={onAddToProject}
                >
                  {isLinkedToCurrentProject ? (
                    <Check aria-hidden="true" />
                  ) : isAdding ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <BookPlus aria-hidden="true" />
                  )}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent sideOffset={6}>{addLabel}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </article>
  );
}

function LibraryAssetPreviewDialog({
  asset,
  onClose,
}: {
  asset: GeneratedLibraryAsset | null;
  onClose: () => void;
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

  return (
    <div
      aria-labelledby="library-asset-preview-title"
      aria-modal="true"
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-6"
      role="dialog"
      onMouseDown={onClose}
    >
      <div
        className="grid max-h-[calc(100vh-48px)] w-full max-w-5xl grid-cols-[minmax(0,1fr)_320px] overflow-hidden rounded-md bg-card shadow-xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="grid min-h-0 place-items-center bg-muted p-4">
          {asset.url ? (
            <img
              alt={asset.title}
              className="max-h-[calc(100vh-96px)] max-w-full object-contain"
              decoding="async"
              draggable={false}
              src={asset.url}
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
              <Badge variant="secondary">{categoryLabels[asset.category]}</Badge>
              <h3
                className="m-0 text-lg font-semibold tracking-normal"
                id="library-asset-preview-title"
              >
                {asset.title}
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
            {asset.description || "装饰素材"}
          </p>

          <div className="flex flex-wrap gap-1.5">
            {(asset.tags.length > 0 ? asset.tags : ["装饰"]).map((tag) => (
              <span
                className={libraryTagChipClassName}
                key={tag}
              >
                {tag}
              </span>
            ))}
          </div>

          <div className="grid gap-1.5">
            <span className="text-xs font-medium text-foreground">生成提示词</span>
            <p className="m-0 rounded-md bg-muted/60 p-3 text-xs leading-5 text-muted-foreground">
              {asset.prompt}
            </p>
          </div>

          <dl className="grid gap-2 text-xs text-muted-foreground">
            <div className="flex justify-between gap-3">
              <dt>创建时间</dt>
              <dd className="m-0 text-foreground">
                {formatAssetTime(asset.createdAt)}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>格式</dt>
              <dd className="m-0 text-foreground">{asset.mimeType}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}

function LibraryAssetImage({
  alt,
  imageClassName,
  src,
}: {
  alt: string;
  imageClassName: string;
  src: string;
}) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setIsLoaded(false);
    setHasError(false);
  }, [src]);

  return (
    <span className="relative block h-full w-full overflow-hidden bg-muted">
      {!isLoaded && !hasError ? (
        <span className="absolute inset-0 grid place-items-center bg-muted">
          <Image className="size-6 text-muted-foreground/50" aria-hidden="true" />
        </span>
      ) : null}

      {hasError ? (
        <span className="absolute inset-0 grid place-items-center bg-muted">
          <Image className="size-6 text-muted-foreground" aria-hidden="true" />
        </span>
      ) : (
        <img
          alt={alt}
          className={`${imageClassName} ${isLoaded ? "opacity-100" : "opacity-0"}`}
          decoding="async"
          draggable={false}
          src={src}
          onError={() => setHasError(true)}
          onLoad={() => setIsLoaded(true)}
        />
      )}
    </span>
  );
}

function LibraryEmptyState() {
  return (
    <section className="grid min-h-[420px] place-items-center rounded-md border border-dashed border-border bg-card/50 p-6 text-center">
      <div className="grid max-w-[420px] gap-3">
        <div className="mx-auto grid size-10 place-items-center rounded-md border border-border bg-background">
          <Sparkles className="size-5 text-primary" aria-hidden="true" />
        </div>
        <div className="grid gap-1">
          <h3 className="m-0 text-base font-semibold tracking-normal">
            从一句素材需求开始
          </h3>
          <p className="m-0 text-sm leading-6 text-muted-foreground">
            生成几张适合光照机关的金色小星星和纸纹背景
          </p>
        </div>
      </div>
    </section>
  );
}

function LibraryNoResults({
  onClearFilters,
}: {
  onClearFilters: () => void;
}) {
  return (
    <section className="grid min-h-[320px] place-items-center rounded-md border border-dashed border-border bg-muted/20 p-6 text-center">
      <div className="grid max-w-[360px] gap-3">
        <div className="mx-auto grid size-9 place-items-center rounded-md border border-border bg-background">
          <Search className="size-4 text-muted-foreground" aria-hidden="true" />
        </div>
        <div className="grid gap-1">
          <h3 className="m-0 text-sm font-semibold tracking-normal">
            没有匹配的素材
          </h3>
          <p className="m-0 text-sm leading-6 text-muted-foreground">
            换个关键词，或清除筛选后重新浏览。
          </p>
        </div>
        <Button
          className="mx-auto"
          size="sm"
          type="button"
          variant="outline"
          onClick={onClearFilters}
        >
          <X aria-hidden="true" />
          清除筛选
        </Button>
      </div>
    </section>
  );
}

function getVisibleLibraryAssets(
  assets: GeneratedLibraryAsset[],
  filters: {
    activeProjectId: string | null;
    activeTag: string | null;
    categoryFilter: CategoryFilter;
    projectLinkFilter: ProjectLinkFilter;
    query: string;
    sortMode: SortMode;
  }
) {
  const normalizedQuery = normalizeSearchText(filters.query);

  return assets
    .filter((asset) => {
      if (
        filters.categoryFilter !== "all" &&
        asset.category !== filters.categoryFilter
      ) {
        return false;
      }

      if (filters.activeTag && !asset.tags.includes(filters.activeTag)) {
        return false;
      }

      if (
        filters.activeProjectId &&
        filters.projectLinkFilter !== "all" &&
        isAssetLinkedToProject(asset, filters.activeProjectId) !==
          (filters.projectLinkFilter === "linked")
      ) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      return normalizeSearchText(getLibraryAssetSearchText(asset)).includes(
        normalizedQuery
      );
    })
    .sort((left, right) => {
      if (filters.sortMode === "oldest") {
        return Date.parse(left.createdAt) - Date.parse(right.createdAt);
      }

      if (filters.sortMode === "title") {
        return left.title.localeCompare(right.title, "zh-Hans-CN");
      }

      return Date.parse(right.createdAt) - Date.parse(left.createdAt);
    });
}

function getLibraryAssetSearchText(asset: GeneratedLibraryAsset) {
  return [
    asset.title,
    asset.description,
    asset.prompt,
    categoryLabels[asset.category],
    ...asset.tags,
  ]
    .filter(Boolean)
    .join(" ");
}

function normalizeSearchText(value: string) {
  return value.trim().toLocaleLowerCase();
}

function isAssetLinkedToProject(
  asset: GeneratedLibraryAsset,
  projectId: string
) {
  return asset.linkedProjectIds?.includes(projectId) ?? false;
}

function getTopLibraryTags(assets: GeneratedLibraryAsset[]) {
  const tagCounts = new Map<string, number>();

  assets.forEach((asset) => {
    asset.tags.forEach((tag) => {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    });
  });

  return Array.from(tagCounts.entries())
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .slice(0, 12)
    .map(([tag]) => tag);
}

function createDraftConversationId() {
  const randomPart = Math.random().toString(36).slice(2, 10);

  return `draft-${Date.now().toString(36)}-${randomPart}`;
}

function mergeProgressEvent(
  events: RunProgressEvent[],
  nextEvent: RunProgressEvent
) {
  const existingIndex = events.findIndex((event) => event.id === nextEvent.id);

  if (existingIndex === -1) {
    return [...events, nextEvent];
  }

  return events.map((event, index) =>
    index === existingIndex ? nextEvent : event
  );
}

function formatAssetTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "刚刚";
  }

  return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function stripAttachmentPreviewUrls(
  attachments: ChatImageAttachment[]
): ChatImageAttachment[] {
  return attachments.map(({ id, type, name, mimeType, size, path }) => ({
    id,
    type,
    name,
    mimeType,
    size,
    path,
  }));
}

function formatError(error: unknown, fallback: string) {
  if (!(error instanceof Error) || !error.message.trim()) {
    return fallback;
  }

  return error.message
    .trim()
    .replace(/^Error invoking remote method ['"][^'"]+['"]:\s*Error:\s*/u, "");
}
