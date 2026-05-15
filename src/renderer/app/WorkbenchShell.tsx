import { useCallback, useEffect, useState } from "react";
import {
  AppHeader,
  type WorkbenchSurface,
} from "@/app/AppHeader";
import { BookWorkspacePage } from "@/app/BookWorkspacePage";
import { AssetLibraryPage } from "@/components/library/AssetLibraryPage";
import { workspaceTabMetadata } from "@/components/workbench/workspaceTabs";
import { ensureSentMessage } from "@/lib/chatMessages";
import type {
  ChatImageAttachment,
  ChatMessage,
  ConversationSummary,
  CurrentProjectContext,
  RunProgressEvent,
  WorkspaceTab,
} from "@shared/types/chat";
import type {
  NepalProjectDocument,
  ProjectHandle,
  ProjectWorkspaceState,
} from "@shared/types";
import {
  CHAT_IMAGE_ATTACHMENT_LIMIT,
  CHAT_IMAGE_ATTACHMENT_MAX_BYTES,
} from "@shared/types/chat";

export function WorkbenchShell() {
  const [activeSurface, setActiveSurface] =
    useState<WorkbenchSurface>("Book");
  const [projectContext, setProjectContext] =
    useState<CurrentProjectContext | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("Memory");
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [progressEvents, setProgressEvents] = useState<RunProgressEvent[]>([]);
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<ChatImageAttachment[]>([]);
  const [projectDocument, setProjectDocument] =
    useState<NepalProjectDocument | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(false);
  const [isProjectLoading, setIsProjectLoading] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [isSavingAttachments, setIsSavingAttachments] = useState(false);
  const projectId = projectContext?.projectId ?? null;
  const selectedPageId = projectContext?.pageId;

  useEffect(() => {
    if (!projectId) {
      return;
    }

    void window.nepal.rememberProjectWorkspaceState(
      projectId,
      workspaceStateForView(activeTab, selectedPageId)
    );
  }, [activeTab, projectId, selectedPageId]);

  const beginDraftConversation = useCallback(
    () => {
      const conversationId = createDraftConversationId();

      setActiveConversationId(conversationId);
      setMessages([]);
      setProgressEvents([]);
      setAttachments([]);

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
      setProgressEvents([]);
    },
    []
  );

  const activateProject = useCallback(
    async (project: ProjectHandle) => {
      const document = await window.nepal.readProject(project.id);
      const workspaceState = restoreWorkspaceState(
        project.workspaceState,
        document
      );
      const context = contextForProject(
        project,
        workspaceState.currentTab,
        workspaceState.pageId
      );

      setProjectContext(context);
      setProjectDocument(document);
      setActiveTab(context.currentTab);
      setDraft("");
      setAttachments([]);
      setProgressEvents([]);

      const loadedConversations = await window.nepalChat.listConversations(
        context.projectId
      );
      const visibleConversations = filterVisibleConversations(
        loadedConversations
      );

      setConversations(visibleConversations);

      if (visibleConversations[0]) {
        await openConversation(context, visibleConversations[0].id);
      } else {
        beginDraftConversation();
      }
    },
    [beginDraftConversation, openConversation]
  );

  useEffect(() => {
    let isMounted = true;

    async function restoreLastProject() {
      setIsProjectLoading(true);
      setIsBootstrapping(true);

      try {
        const project = await window.nepal.loadLastProject();

        if (!isMounted) {
          return;
        }

        if (project) {
          await activateProject(project);
        }
      } catch (error) {
        if (isMounted) {
          setProjectContext(null);
          setProjectDocument(null);
          setConversations([]);
          setMessages([]);
          setActiveConversationId(null);
          setWorkspaceError(formatError(error, "恢复上次打开的项目失败。"));
        }
      } finally {
        if (isMounted) {
          setIsProjectLoading(false);
          setIsBootstrapping(false);
        }
      }
    }

    void restoreLastProject();

    return () => {
      isMounted = false;
    };
  }, [activateProject]);

  async function runProjectSelection(
    action: () => Promise<ProjectHandle | null>,
    fallbackMessage: string
  ) {
    if (isProjectLoading || isRunning) {
      return;
    }

    setIsProjectLoading(true);
    setIsBootstrapping(true);
    setWorkspaceError(null);

    try {
      const project = await action();

      if (project) {
        await activateProject(project);
      }
    } catch (error) {
      setProjectContext(null);
      setProjectDocument(null);
      setConversations([]);
      setMessages([]);
      setActiveConversationId(null);
      setWorkspaceError(formatError(error, fallbackMessage));
    } finally {
      setIsProjectLoading(false);
      setIsBootstrapping(false);
    }
  }

  async function handleCreateProject() {
    const name = window.prompt("记忆书名称", "未命名记忆书");

    if (name === null) {
      return;
    }

    await runProjectSelection(
      () =>
        window.nepal.createProject({
          name: name.trim() || "未命名记忆书",
        }),
      "创建记忆书失败。"
    );
  }

  async function handleOpenProject() {
    await runProjectSelection(
      () => window.nepal.openProject(),
      "打开记忆书失败。"
    );
  }

  function handleSelectTab(tab: WorkspaceTab) {
    setActiveTab(tab);
    setProjectContext((currentContext) =>
      currentContext ? contextForTab(currentContext, tab) : currentContext
    );
  }

  const handleSelectPreviewPage = useCallback((pageId: string | undefined) => {
    setProjectContext((currentContext) =>
      currentContext ? { ...currentContext, pageId } : currentContext
    );
  }, []);

  function handleNewConversation() {
    if (!projectContext || isRunning) {
      return;
    }

    beginDraftConversation();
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
      context: contextForChat(projectContext, activeTab),
      sentAttachments: attachments,
      userRequest: draft,
    });
  }

  async function submitCodexTurn({
    context,
    sentAttachments,
    userRequest,
  }: {
    context: CurrentProjectContext;
    sentAttachments: ChatImageAttachment[];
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
      existingConversationId ?? beginDraftConversation();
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
          label: "发送上下文",
          content: formatContextTag(context),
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

    try {
      const result = await window.nepalChat.runTurn(
        {
          projectId: context.projectId,
          conversationId,
          userRequest: trimmedRequest,
          context,
          chips: [],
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
      setProjectContext((currentContext) =>
        currentContext
          ? {
              ...currentContext,
              currentTab: context.currentTab,
              selectionPaths: selectionPathsForTab(context.currentTab),
            }
          : context
      );
      setProjectDocument(await window.nepal.readProject(context.projectId));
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

  async function handleProjectAssetAdded() {
    if (!projectContext) {
      return;
    }

    setProjectDocument(await window.nepal.readProject(projectContext.projectId));
  }

  async function handleProjectDocumentChange(document: NepalProjectDocument) {
    if (!projectContext) {
      return;
    }

    setProjectDocument(document);

    try {
      await window.nepal.writeProject(projectContext.projectId, document);
    } catch (error) {
      addAssistantMessage(formatError(error, "保存项目设置失败。"));
      setProjectDocument(await window.nepal.readProject(projectContext.projectId));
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
      <AppHeader
        activeSurface={activeSurface}
        hasProject={Boolean(projectContext)}
        isProjectLoading={isProjectLoading}
        isRunning={isRunning}
        projectTitle={projectContext?.projectTitle ?? null}
        onCreateProject={() => void handleCreateProject()}
        onOpenProject={() => void handleOpenProject()}
        onSelectSurface={setActiveSurface}
        onStartCollect={handleNewConversation}
      />

      {activeSurface === "Library" ? (
        <AssetLibraryPage
          projectContext={projectContext}
          onProjectAssetAdded={handleProjectAssetAdded}
        />
      ) : (
        <BookWorkspacePage
          activeConversationId={activeConversationId}
          activeTab={activeTab}
          attachments={attachments}
          conversations={conversations}
          draft={draft}
          isBootstrapping={isBootstrapping}
          isProjectLoading={isProjectLoading}
          isRunning={isRunning}
          isSavingAttachments={isSavingAttachments}
          messages={messages}
          progressEvents={progressEvents}
          projectContext={projectContext}
          projectDocument={projectDocument}
          workspaceError={workspaceError}
          onAddAttachments={(files) => void handleAddAttachments(files)}
          onCreateProject={() => void handleCreateProject()}
          onDraftChange={setDraft}
          onNewConversation={handleNewConversation}
          onOpenCodexJsonl={() => void handleOpenCodexJsonl()}
          onOpenProject={() => void handleOpenProject()}
          onProjectDocumentChange={(document) =>
            void handleProjectDocumentChange(document)
          }
          onRemoveAttachment={(attachmentId) =>
            setAttachments((currentAttachments) =>
              currentAttachments.filter(
                (attachment) => attachment.id !== attachmentId
              )
            )
          }
          onRestoreRun={(runId) => void handleRestoreRun(runId)}
          onSelectConversation={(conversationId) =>
            void handleSelectConversation(conversationId)
          }
          onSelectPage={handleSelectPreviewPage}
          onSelectTab={handleSelectTab}
          onSend={() => void handleSend()}
        />
      )}
    </main>
  );
}

function contextForProject(
  project: ProjectHandle,
  tab: WorkspaceTab,
  pageId?: string
): CurrentProjectContext {
  return {
    projectId: project.id,
    projectTitle: project.name,
    projectPath: project.rootPath,
    currentTab: tab,
    ...(pageId ? { pageId } : {}),
    selectionPaths: selectionPathsForTab(tab),
  };
}

function contextForTab(
  currentContext: CurrentProjectContext,
  tab: WorkspaceTab
): CurrentProjectContext {
  return {
    ...currentContext,
    currentTab: tab,
    selectionPaths: selectionPathsForTab(tab),
  };
}

function contextForChat(
  currentContext: CurrentProjectContext,
  tab: WorkspaceTab
): CurrentProjectContext {
  return {
    projectId: currentContext.projectId,
    projectTitle: currentContext.projectTitle,
    projectPath: currentContext.projectPath,
    currentTab: tab,
    selectionPaths: selectionPathsForTab(tab),
    ...(tab === "Arrangement" && currentContext.pageId
      ? { pageId: currentContext.pageId }
      : {}),
  };
}

function workspaceStateForView(
  currentTab: WorkspaceTab,
  pageId: string | undefined
): ProjectWorkspaceState {
  return {
    currentTab,
    ...(pageId ? { pageId } : {}),
  };
}

function restoreWorkspaceState(
  workspaceState: ProjectWorkspaceState | undefined,
  projectDocument: NepalProjectDocument
): ProjectWorkspaceState {
  const pageId = projectDocument.pages.some(
    (page) => page.id === workspaceState?.pageId
  )
    ? workspaceState?.pageId
    : undefined;

  return {
    currentTab: workspaceState?.currentTab ?? "Memory",
    ...(pageId ? { pageId } : {}),
  };
}

function selectionPathsForTab(tab: WorkspaceTab) {
  switch (tab) {
    case "Memory":
      return ["notes/brief.md", "notes/memories.md"];
    case "Assets":
      return ["notes/asset-index.md", "assets/original"];
    case "Arrangement":
      return ["notes/arrangement.md", "project.json"];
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

function formatContextTag(context: CurrentProjectContext) {
  return [
    `workspace: ${workspaceTabMetadata[context.currentTab].label}`,
    context.currentTab === "Arrangement" && context.pageId
      ? `page_id: ${context.pageId}`
      : null,
    `selected_paths: ${context.selectionPaths.join(", ") || "none"}`,
  ]
    .filter(Boolean)
    .join("\n");
}

function formatError(error: unknown, fallback: string) {
  if (!(error instanceof Error) || !error.message.trim()) {
    return fallback;
  }

  return error.message
    .trim()
    .replace(/^Error invoking remote method ['"][^'"]+['"]:\s*Error:\s*/u, "");
}
