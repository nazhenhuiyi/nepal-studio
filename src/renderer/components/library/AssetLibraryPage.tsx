import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BookPlus,
  Check,
  Image,
  Loader2,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CodexChatPanel } from "@/components/chat/CodexChatPanel";
import { ensureSentMessage } from "@/lib/chatMessages";
import {
  CHAT_IMAGE_ATTACHMENT_LIMIT,
  CHAT_IMAGE_ATTACHMENT_MAX_BYTES,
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
  const [pendingProjectAssetId, setPendingProjectAssetId] = useState<string | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  const activeProjectId = projectContext?.projectId ?? null;
  const sortedAssets = useMemo(
    () =>
      [...assets].sort(
        (left, right) =>
          Date.parse(right.createdAt) - Date.parse(left.createdAt)
      ),
    [assets]
  );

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
      const remainingSlots = CHAT_IMAGE_ATTACHMENT_LIMIT - attachments.length;

      if (remainingSlots <= 0) {
        throw new Error(`每轮最多上传 ${CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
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
          CHAT_IMAGE_ATTACHMENT_LIMIT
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

  return (
    <section className="grid min-h-0 grid-cols-[minmax(0,1fr)_400px] overflow-hidden">
      <div className="min-h-0 overflow-y-auto bg-background p-6">
        <div className="grid min-h-full content-start gap-4">
          <LibraryHeader
            assetCount={sortedAssets.length}
            error={error}
            isRunning={isRunning}
          />

          {sortedAssets.length > 0 ? (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
              {sortedAssets.map((asset) => (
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
                />
              ))}
            </div>
          ) : (
            <LibraryEmptyState />
          )}
        </div>
      </div>

      <CodexChatPanel
        activeConversationId={activeConversationId}
        acceptedImageMimeTypes={libraryReferenceImageMimeTypes}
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
        onRestoreRun={() => undefined}
        onSelectConversation={(conversationId) =>
          void handleSelectConversation(conversationId)
        }
        onSend={() => void handleSend()}
      />
    </section>
  );
}

function LibraryHeader({
  assetCount,
  error,
  isRunning,
}: {
  assetCount: number;
  error: string | null;
  isRunning: boolean;
}) {
  return (
    <header className="grid gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-1">
          <p className="m-0 flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Sparkles className="size-3.5" aria-hidden="true" />
            全局素材库
          </p>
          <h2 className="m-0 text-lg font-semibold tracking-normal">
            装饰视觉素材
          </h2>
        </div>
        <Badge variant="outline">{assetCount} 个素材</Badge>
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
    </header>
  );
}

function LibraryAssetCard({
  asset,
  isAdding,
  isLinkedToCurrentProject,
  isProjectAvailable,
  onAddToProject,
}: {
  asset: GeneratedLibraryAsset;
  isAdding: boolean;
  isLinkedToCurrentProject: boolean;
  isProjectAvailable: boolean;
  onAddToProject: () => void;
}) {
  return (
    <article className="grid min-w-0 overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div className="aspect-square min-w-0 overflow-hidden bg-muted">
        {asset.url ? (
          <img
            src={asset.url}
            alt={asset.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="grid h-full place-items-center">
            <Image className="size-6 text-muted-foreground" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="grid min-w-0 gap-3 p-3">
        <div className="grid min-w-0 gap-1">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <h3 className="m-0 truncate text-sm font-semibold tracking-normal">
              {asset.title}
            </h3>
            <Badge variant="secondary">{categoryLabels[asset.category]}</Badge>
          </div>
          <p className="m-0 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground">
            {asset.description || "装饰素材"}
          </p>
        </div>

        <div className="flex min-w-0 flex-wrap gap-1">
          {(asset.tags.length > 0 ? asset.tags.slice(0, 4) : ["装饰"]).map(
            (tag) => (
              <span
                key={tag}
                className="rounded-sm bg-muted px-1.5 py-0.5 text-[0.65rem] text-muted-foreground"
              >
                {tag}
              </span>
            )
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 truncate text-[0.65rem] text-muted-foreground">
            {formatAssetTime(asset.createdAt)}
          </span>
          <Button
            size="sm"
            type="button"
            variant={isLinkedToCurrentProject ? "secondary" : "outline"}
            disabled={!isProjectAvailable || isAdding || isLinkedToCurrentProject}
            onClick={onAddToProject}
          >
            {isLinkedToCurrentProject ? (
              <Check aria-hidden="true" />
            ) : isAdding ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <BookPlus aria-hidden="true" />
            )}
            {isLinkedToCurrentProject ? "已加入" : "加入当前书"}
          </Button>
        </div>
      </div>
    </article>
  );
}

function LibraryEmptyState() {
  return (
    <section className="grid min-h-[420px] place-items-center rounded-lg border border-dashed border-border bg-card/50 p-6 text-center">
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
