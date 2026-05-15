import { useCallback, useEffect, useState } from "react";
import { BookOpenText, FileText, FolderOpen, Send, Settings2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CodexChatPanel } from "@/components/chat/CodexChatPanel";
import { LeftSidebar } from "@/components/workbench/LeftSidebar";
import { PreviewPanel } from "@/components/workbench/PreviewPanel";
import { ensureSentMessage } from "@/lib/chatMessages";
import type {
  ChatImageAttachment,
  ChatMessage,
  ContextChipSummary,
  ConversationSummary,
  CurrentProjectContext,
  RunProgressEvent,
  WorkspaceTab,
} from "@shared/types/chat";
import {
  CHAT_IMAGE_ATTACHMENT_LIMIT,
  CHAT_IMAGE_ATTACHMENT_MAX_BYTES,
} from "@shared/types/chat";

export function WorkbenchShell() {
  const [projectContext, setProjectContext] =
    useState<CurrentProjectContext | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("Brief");
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [progressEvents, setProgressEvents] = useState<RunProgressEvent[]>([]);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<ChatImageAttachment[]>([]);
  const [chips, setChips] = useState<ContextChipSummary[]>(
    defaultChipsForTab("Brief")
  );
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [isSavingAttachments, setIsSavingAttachments] = useState(false);

  const beginDraftConversation = useCallback(
    (contextChips: ContextChipSummary[] = defaultChipsForTab("Brief")) => {
      const conversationId = createDraftConversationId();

      setActiveConversationId(conversationId);
      setMessages([]);
      setProgressEvents([]);
      setAttachments([]);
      setChips(contextChips);

      return conversationId;
    },
    []
  );

  const openConversation = useCallback(
    async (context: CurrentProjectContext, conversationId: string) => {
      const detail = await window.nepalChat.loadConversation(
        context.projectId,
        conversationId
      );

      setActiveConversationId(detail.conversation.id);
      setMessages(detail.messages);
      setDraft("");
      setAttachments([]);
      setChips(detail.conversation.context?.chips ?? []);
      setProgressEvents([]);
    },
    []
  );

  useEffect(() => {
    let isMounted = true;

    async function boot() {
      setIsBootstrapping(true);

      try {
        const bootResult = await window.nepalChat.bootstrapWorkspace();

        if (!isMounted) {
          return;
        }

        setProjectContext(bootResult.context);
        setActiveTab(bootResult.context.currentTab);
        setChips(defaultChipsForTab(bootResult.context.currentTab));

        const loadedConversations = await window.nepalChat.listConversations(
          bootResult.context.projectId
        );

        if (!isMounted) {
          return;
        }

        const visibleConversations = filterVisibleConversations(
          loadedConversations
        );

        setConversations(visibleConversations);

        if (visibleConversations[0]) {
          await openConversation(bootResult.context, visibleConversations[0].id);
        } else {
          beginDraftConversation(defaultChipsForTab(bootResult.context.currentTab));
        }
      } catch (error) {
        setMessages([
          {
            id: "boot-error",
            role: "assistant",
            content: formatError(error, "打开 Nepal Studio 工作区失败。"),
            createdAt: new Date().toISOString(),
            conversationId: "local",
          },
        ]);
      } finally {
        if (isMounted) {
          setIsBootstrapping(false);
        }
      }
    }

    void boot();

    return () => {
      isMounted = false;
    };
  }, [beginDraftConversation, openConversation]);

  function handleSelectTab(tab: WorkspaceTab) {
    setActiveTab(tab);
    setChips(defaultChipsForTab(tab));
    setProjectContext((currentContext) =>
      currentContext ? contextForTab(currentContext, tab) : currentContext
    );
  }

  function handleNewConversation() {
    if (isRunning) {
      return;
    }

    beginDraftConversation(defaultChipsForTab(activeTab));
    setDraft("");
  }

  async function handleSelectConversation(conversationId: string) {
    if (!projectContext || isRunning) {
      return;
    }

    await openConversation(projectContext, conversationId);
  }

  async function handleAddAttachments(files: File[]) {
    if (!projectContext || isRunning || isSavingAttachments || files.length === 0) {
      return;
    }

    setIsSavingAttachments(true);

    try {
      const remainingSlots = CHAT_IMAGE_ATTACHMENT_LIMIT - attachments.length;

      if (remainingSlots <= 0) {
        throw new Error(`每轮最多上传 ${CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
      }

      const selectedFiles = files.slice(0, remainingSlots);
      const oversizedFile = selectedFiles.find(
        (file) => file.size > CHAT_IMAGE_ATTACHMENT_MAX_BYTES
      );

      if (oversizedFile) {
        throw new Error(
          `单张图片不能超过 ${Math.round(CHAT_IMAGE_ATTACHMENT_MAX_BYTES / 1024 / 1024)}MB。`
        );
      }

      const result = await window.nepalChat.saveImageAttachments(
        projectContext.projectId,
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
    } catch (error) {
      addAssistantMessage(formatError(error, "图片添加失败。"));
    } finally {
      setIsSavingAttachments(false);
    }
  }

  async function handleSend() {
    if (!projectContext) {
      return;
    }

    await submitCodexTurn({
      context: contextForTab(projectContext, activeTab),
      sentAttachments: attachments,
      sentChips: chips,
      userRequest: draft,
    });
  }

  async function submitCodexTurn({
    context,
    sentAttachments,
    sentChips,
    userRequest,
  }: {
    context: CurrentProjectContext;
    sentAttachments: ChatImageAttachment[];
    sentChips: ContextChipSummary[];
    userRequest: string;
  }) {
    const trimmedRequest =
      userRequest.trim() ||
      (sentAttachments.length > 0 ? "请查看我上传的图片。" : "");

    if (!trimmedRequest || isRunning || isSavingAttachments) {
      return;
    }

    const existingConversationId = activeConversationId;
    const conversationId =
      existingConversationId ?? beginDraftConversation(sentChips);
    const optimisticMessage: ChatMessage = {
      id: `optimistic-${Date.now()}`,
      role: "user",
      content: trimmedRequest,
      createdAt: new Date().toISOString(),
      conversationId,
      ...(sentAttachments.length ? { attachments: sentAttachments } : {}),
      contextTags: [
        {
          type: "environment_context",
          label: context.currentTab,
          content: formatContextTag(context, sentChips),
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
    setChips([]);
    setProgressEvents([]);
    setIsRunning(true);

    try {
      const result = await window.nepalChat.runTurn(
        {
          projectId: context.projectId,
          conversationId,
          userRequest: trimmedRequest,
          context,
          chips: sentChips,
          attachments: stripAttachmentPreviewUrls(sentAttachments),
        },
        (event) => {
          setProgressEvents((currentEvents) =>
            mergeProgressEvent(currentEvents, event)
          );
        }
      );

      setConversations(filterVisibleConversations(result.conversations));
      setActiveConversationId(result.conversation.id);
      setMessages(ensureSentMessage(result.messages, optimisticMessage));
      setProjectContext(context);
    } catch (error) {
      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `error-${Date.now()}`,
          role: "assistant",
          content: formatError(error, "Codex 对话失败。"),
          createdAt: new Date().toISOString(),
          conversationId,
        },
      ]);
    } finally {
      setIsRunning(false);
      setProgressEvents([]);
    }
  }

  async function handleRestoreRun(runId: string) {
    if (!projectContext || isRunning) {
      return;
    }

    setIsRunning(true);

    try {
      const result = await window.nepalChat.restoreRun(
        projectContext.projectId,
        runId
      );

      setMessages((currentMessages) => [
        ...currentMessages,
        {
          id: `restore-${runId}-${Date.now()}`,
          role: "assistant",
          content: "已恢复本轮前状态，项目文件可以继续编辑。",
          createdAt: result.restoredAt,
          conversationId: activeConversationId ?? "local",
          changedFiles: result.restoredFiles,
        },
      ]);
    } catch (error) {
      addAssistantMessage(formatError(error, "恢复失败。"));
    } finally {
      setIsRunning(false);
    }
  }

  async function handleOpenCodexJsonl() {
    if (!projectContext || !activeConversationId) {
      return;
    }

    try {
      await window.nepalChat.openConversationCodexJsonl(
        projectContext.projectId,
        activeConversationId
      );
    } catch (error) {
      addAssistantMessage(formatError(error, "打开 JSONL 文件失败。"));
    }
  }

  function addAssistantMessage(content: string) {
    setMessages((currentMessages) => [
      ...currentMessages,
      {
        id: `local-${Date.now()}`,
        role: "assistant",
        content,
        createdAt: new Date().toISOString(),
        conversationId: activeConversationId ?? "local",
      },
    ]);
  }

  return (
    <main className="grid h-screen min-w-[var(--app-min-width)] grid-rows-[52px_1fr] overflow-hidden bg-background text-foreground">
      <header className="flex items-center justify-between border-b border-border bg-sidebar px-4">
        <div className="flex min-w-0 items-center gap-3">
          <BookOpenText className="size-4 text-primary" aria-hidden="true" />
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="m-0 text-lg font-semibold tracking-normal">
              Nepal Studio
            </h1>
            <span className="max-w-48 truncate rounded-md border border-border bg-background px-2 py-0.5 text-xs text-muted-foreground">
              {projectContext?.projectTitle ?? "新建记忆书项目"}
            </span>
            <Badge variant="secondary">{activeTab}</Badge>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Settings2 aria-hidden="true" />
            设置
          </Button>
          <Button variant="outline" size="sm">
            <FolderOpen aria-hidden="true" />
            打开项目
          </Button>
          <Button size="sm">
            <FileText aria-hidden="true" />
            新建项目
          </Button>
          <Button size="sm" disabled={isRunning} onClick={handleNewConversation}>
            <Send aria-hidden="true" />
            开始收集
          </Button>
        </div>
      </header>

      <section className="grid min-h-0 grid-cols-[300px_minmax(0,1fr)_400px] overflow-hidden">
        <LeftSidebar
          activeTab={activeTab}
          isRunning={isRunning}
          projectContext={projectContext}
          onSelectTab={handleSelectTab}
          onStartDraft={handleNewConversation}
        />
        <PreviewPanel activeTab={activeTab} projectContext={projectContext} />
        <CodexChatPanel
          activeConversationId={activeConversationId}
          attachments={attachments}
          chips={chips}
          conversations={conversations}
          draft={draft}
          isBootstrapping={isBootstrapping}
          isRunning={isRunning}
          isSavingAttachments={isSavingAttachments}
          messages={messages}
          progressEvents={progressEvents}
          projectContext={projectContext}
          onAddAttachments={(files) => void handleAddAttachments(files)}
          onDraftChange={setDraft}
          onNewConversation={handleNewConversation}
          onOpenCodexJsonl={() => void handleOpenCodexJsonl()}
          onRemoveAttachment={(attachmentId) =>
            setAttachments((currentAttachments) =>
              currentAttachments.filter(
                (attachment) => attachment.id !== attachmentId
              )
            )
          }
          onRemoveChip={(chipId) =>
            setChips((currentChips) =>
              currentChips.filter((chip) => chip.id !== chipId)
            )
          }
          onRestoreRun={(runId) => void handleRestoreRun(runId)}
          onSelectConversation={(conversationId) =>
            void handleSelectConversation(conversationId)
          }
          onSend={() => void handleSend()}
        />
      </section>
    </main>
  );
}

function contextForTab(
  currentContext: CurrentProjectContext,
  tab: WorkspaceTab
): CurrentProjectContext {
  return {
    ...currentContext,
    currentTab: tab,
    pageId: undefined,
    selectionPaths: selectionPathsForTab(tab),
  };
}

function selectionPathsForTab(tab: WorkspaceTab) {
  switch (tab) {
    case "Brief":
      return ["notes/brief.md"];
    case "Memories":
      return ["notes/memories.md"];
    case "Assets":
      return ["notes/asset-index.md", "assets/original"];
    case "Arrangement":
      return ["notes/arrangement.md", "project.json"];
  }
}

function defaultChipsForTab(tab: WorkspaceTab): ContextChipSummary[] {
  const filePaths = selectionPathsForTab(tab);

  return [
    {
      id: `intent-${tab.toLowerCase()}`,
      type: "intent",
      label: tabIntentLabel(tab),
      removable: true,
    },
    {
      id: `scope-${tab.toLowerCase()}`,
      type: "scope",
      label: tab,
      value: tab,
      removable: true,
    },
    ...filePaths.map((filePath) => ({
      id: `file-${filePath}`,
      type: "file" as const,
      label: filePath,
      sourcePath: filePath,
      removable: true,
    })),
    {
      id: `boundary-${tab.toLowerCase()}`,
      type: "boundary",
      label: "默认先给建议，确认后再写文件",
      removable: true,
    },
  ];
}

function tabIntentLabel(tab: WorkspaceTab) {
  switch (tab) {
    case "Brief":
      return "整理创作简报";
    case "Memories":
      return "梳理真实记忆";
    case "Assets":
      return "盘点素材线索";
    case "Arrangement":
      return "规划页面编排";
  }
}

function createDraftConversationId() {
  const randomPart = Math.random().toString(36).slice(2, 10);

  return `draft-${Date.now().toString(36)}-${randomPart}`;
}

function filterVisibleConversations(conversations: ConversationSummary[]) {
  return conversations.filter((conversation) => conversation.status !== "empty");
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

function formatContextTag(
  context: CurrentProjectContext,
  sentChips: ContextChipSummary[]
) {
  return [
    `tab: ${context.currentTab}`,
    `selected_paths: ${context.selectionPaths.join(", ") || "none"}`,
    `chips: ${sentChips.map((chip) => chip.label).join(", ") || "none"}`,
  ].join("\n");
}

function formatError(error: unknown, fallback: string) {
  if (!(error instanceof Error) || !error.message.trim()) {
    return fallback;
  }

  return error.message
    .trim()
    .replace(/^Error invoking remote method ['"][^'"]+['"]:\s*Error:\s*/u, "");
}
