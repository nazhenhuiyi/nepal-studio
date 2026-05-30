import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AppHeader,
  type WorkbenchSurface,
} from "@/app/AppHeader";
import { BookWorkspacePage } from "@/app/BookWorkspacePage";
import { CreateProjectDialog } from "@/app/CreateProjectDialog";
import { BookReaderOverlay } from "@/components/book-reader/BookReaderOverlay";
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
  Asset,
  AssetCapability,
  NepalProjectDocument,
  Page,
  ProjectHandle,
  ProjectNotes,
  ProjectWorkspaceState,
} from "@shared/types";
import type { WorkbenchContextValue } from "./WorkbenchContext";
import { WorkbenchProvider } from "./WorkbenchProvider";
import {
  CHAT_IMAGE_ATTACHMENT_MAX_BYTES,
  DEFAULT_WORKSPACE_TAB,
  type ChatImageAttachmentMode,
  PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT,
} from "@shared/types/chat";

export function WorkbenchShell() {
  const [activeSurface, setActiveSurface] =
    useState<WorkbenchSurface>("Book");
  const [projectContext, setProjectContext] =
    useState<CurrentProjectContext | null>(null);
  const [activeTab, setActiveTab] =
    useState<WorkspaceTab>(DEFAULT_WORKSPACE_TAB);
  const [chatPanelState, setChatPanelState] = useState<
    NonNullable<ProjectWorkspaceState["chatPanel"]>
  >({});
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
  const [projectNotes, setProjectNotes] = useState<ProjectNotes>({});
  const projectDocumentRef = useRef<NepalProjectDocument | null>(null);
  const finishedPreviewButtonRef = useRef<HTMLButtonElement>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [finishedBookSnapshot, setFinishedBookSnapshot] =
    useState<FinishedBookPreviewSnapshot | null>(null);
  const [isCreateProjectDialogOpen, setIsCreateProjectDialogOpen] =
    useState(false);
  const [createProjectError, setCreateProjectError] = useState<string | null>(
    null
  );
  const [isBootstrapping, setIsBootstrapping] = useState(false);
  const [isProjectLoading, setIsProjectLoading] = useState(true);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isSavingAttachments, setIsSavingAttachments] = useState(false);
  const [recentGeneratedAssetId, setRecentGeneratedAssetId] =
    useState<string | null>(null);
  const [projectAssetGenerationWarning, setProjectAssetGenerationWarning] =
    useState<string | null>(null);
  const isSubmittingRef = useRef(false);
  const projectId = projectContext?.projectId ?? null;
  const selectedPageId = projectContext?.pageId;

  useEffect(() => {
    projectDocumentRef.current = projectDocument;
  }, [projectDocument]);

  const setCurrentProjectDocument = useCallback(
    (document: NepalProjectDocument | null) => {
      projectDocumentRef.current = document;
      setProjectDocument(document);
    },
    []
  );

  const reloadProjectData = useCallback(
    async (projectId: string) => {
      const [document, notes] = await Promise.all([
        window.nepal.readProject(projectId),
        window.nepal.readProjectNotes(projectId),
      ]);

      setCurrentProjectDocument(document);
      setProjectNotes(notes);

      return { document, notes };
    },
    [setCurrentProjectDocument]
  );

  useEffect(() => {
    if (!projectId) {
      return;
    }

    void window.nepal.rememberProjectWorkspaceState(
      projectId,
      workspaceStateForView(activeTab, selectedPageId, chatPanelState)
    );
  }, [activeTab, chatPanelState, projectId, selectedPageId]);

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
      const { document, notes } = await reloadProjectData(project.id);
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
      setCurrentProjectDocument(document);
      setProjectNotes(notes);
      setActiveTab(context.currentTab);
      setChatPanelState(workspaceState.chatPanel ?? {});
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
    [beginDraftConversation, openConversation, reloadProjectData, setCurrentProjectDocument]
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
          setCurrentProjectDocument(null);
          setProjectNotes({});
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
  }, [activateProject, setCurrentProjectDocument]);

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
      setCurrentProjectDocument(null);
      setProjectNotes({});
      setConversations([]);
      setMessages([]);
      setActiveConversationId(null);
      setWorkspaceError(formatError(error, fallbackMessage));
    } finally {
      setIsProjectLoading(false);
      setIsBootstrapping(false);
    }
  }

  function handleCreateProject() {
    if (isProjectLoading || isRunning) {
      return;
    }

    setCreateProjectError(null);
    setIsCreateProjectDialogOpen(true);
  }

  async function handleSubmitCreateProject(name: string) {
    if (isProjectLoading || isRunning) {
      return;
    }

    const projectName = name.trim();

    setIsProjectLoading(true);
    setIsBootstrapping(true);
    setWorkspaceError(null);
    setCreateProjectError(null);

    try {
      const project = await window.nepal.createProject({
        name: projectName,
      });

      await activateProject(project);
      setActiveSurface("Book");
      setIsCreateProjectDialogOpen(false);
    } catch (error) {
      const message = formatError(error, "创建记忆书失败。");

      setWorkspaceError(message);
      setCreateProjectError(message);
    } finally {
      setIsProjectLoading(false);
      setIsBootstrapping(false);
    }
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

  function handleOpenFinishedBookPreview() {
    const currentDocument = projectDocumentRef.current;

    if (!projectContext || !currentDocument || isProjectLoading) {
      return;
    }

    setFinishedBookSnapshot({
      document: cloneProjectDocument(currentDocument),
      openedAt: Date.now(),
      projectRootPath: projectContext.projectPath,
      projectTitle: projectContext.projectTitle,
    });
  }

  function handleCloseFinishedBookPreview() {
    setFinishedBookSnapshot(null);
    window.requestAnimationFrame(() => {
      finishedPreviewButtonRef.current?.focus();
    });
  }

  async function handlePublishProject() {
    const currentDocument = projectDocumentRef.current;

    if (!projectContext || !currentDocument || isProjectLoading || isPublishing) {
      return;
    }

    setIsPublishing(true);

    try {
      const result = await window.nepal.publishProject({
        document: cloneProjectDocument(currentDocument),
        projectId: projectContext.projectId,
        projectTitle: projectContext.projectTitle,
      });
      const warningCopy =
        result.warnings.length > 0
          ? `\n\n发布完成，但有 ${result.warnings.length} 条提示：\n${result.warnings
              .map((warning) => `- ${warning}`)
              .join("\n")}`
          : "";

      addAssistantMessage(
        `已发布静态记忆书包：\n${result.indexPath}${warningCopy}`
      );
    } catch (error) {
      const message = formatError(error, "发布记忆书失败。");

      if (message !== "发布已取消。") {
        addAssistantMessage(message);
      }
    } finally {
      setIsPublishing(false);
    }
  }

  const handleSelectPreviewPage = useCallback((pageId: string | undefined) => {
    setProjectContext((currentContext) =>
      currentContext ? { ...currentContext, pageId } : currentContext
    );
  }, []);

  const handleChatPanelStateChange = useCallback(
    (nextChatPanelState: NonNullable<ProjectWorkspaceState["chatPanel"]>) => {
      setChatPanelState((currentChatPanelState) =>
        areChatPanelStatesEqual(currentChatPanelState, nextChatPanelState)
          ? currentChatPanelState
          : nextChatPanelState
      );
    },
    []
  );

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

  async function handleAddAttachments(
    files: File[],
    mode: ChatImageAttachmentMode = "reference"
  ) {
    if (!projectContext || isRunning || isSavingAttachments || files.length === 0) {
      return;
    }

    setIsSavingAttachments(true);

    try {
      const remainingSlots = PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT - attachments.length;

      if (remainingSlots <= 0) {
        throw new Error(`每轮最多上传 ${PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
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
        ),
        mode
      );

      setAttachments((currentAttachments) =>
        [...currentAttachments, ...result.attachments].slice(
          0,
          PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT
        )
      );

      if (result.assets.length > 0) {
        await reloadProjectData(projectContext.projectId);
      }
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
    forceNewConversation = false,
    sentAttachments,
    userRequest,
  }: {
    context: CurrentProjectContext;
    forceNewConversation?: boolean;
    sentAttachments: ChatImageAttachment[];
    userRequest: string;
  }): Promise<NepalProjectDocument | null> {
    const trimmedRequest =
      userRequest.trim() ||
      (sentAttachments.length > 0 ? "请查看我上传的图片。" : "");

    if (
      !trimmedRequest ||
      isRunning ||
      isSubmittingRef.current ||
      isSavingAttachments
    ) {
      return null;
    }

    isSubmittingRef.current = true;
    if (forceNewConversation) {
      setChatPanelState((currentChatPanelState) => ({
        ...currentChatPanelState,
        collapsed: false,
      }));
    }

    const existingConversationId = forceNewConversation
      ? null
      : activeConversationId;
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
      const { document } = await reloadProjectData(context.projectId);
      return document;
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
      return null;
    } finally {
      isSubmittingRef.current = false;
      setIsRunning(false);
      setProgressEvents([]);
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

    await reloadProjectData(projectContext.projectId);
  }

  async function handleProjectAssetDelete(assetId: string) {
    if (!projectContext) {
      throw new Error("请先打开一本记忆书。");
    }

    const result = await window.nepal.deleteProjectAsset(
      projectContext.projectId,
      assetId
    );

    setCurrentProjectDocument(result.document);
    setProjectNotes(await window.nepal.readProjectNotes(projectContext.projectId));
    return result;
  }

  async function handleRequestProjectAssetVariant(
    input: Parameters<WorkbenchContextValue["requestProjectAssetVariant"]>[0]
  ) {
    if (!projectContext) {
      throw new Error("请先打开一本记忆书。");
    }

    const sourceAttachment = projectAssetAttachmentForImageGeneration(
      projectDocumentRef.current,
      input.sourceAssetId
    );
    const targetPageId = input.target?.pageId ?? input.decorationTarget?.pageId;
    const previousAssetIds = currentAssetIds(projectDocumentRef.current);
    const variantContext: CurrentProjectContext = targetPageId
      ? {
          ...contextForChat(projectContext, "Arrangement"),
          pageId: targetPageId,
          selectionPaths: ["project.json", "assets/original", "tmp/imagegen"],
        }
      : {
          ...contextForChat(projectContext, "Assets"),
          selectionPaths: ["notes/asset-index.md", "assets/original", "tmp/imagegen"],
        };

    clearProjectAssetGenerationFeedback();

    const documentAfterTurn = await submitCodexTurn({
      context: variantContext,
      forceNewConversation: true,
      sentAttachments: [sourceAttachment],
      userRequest: buildAssetVariantCodexRequest(input),
    });

    updateProjectAssetGenerationFeedback(documentAfterTurn, previousAssetIds);
  }

  async function handleRequestProjectAssetGeneration(
    input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
  ) {
    if (!projectContext) {
      throw new Error("请先打开一本记忆书。");
    }

    const sourceAttachments = (input.sourceAssetIds ?? []).map((sourceAssetId) =>
      projectAssetAttachmentForImageGeneration(
        projectDocumentRef.current,
        sourceAssetId
      )
    );
    const previousAssetIds = currentAssetIds(projectDocumentRef.current);
    const referenceAttachments = input.referenceFiles?.length
      ? await saveReferenceFilesForGeneration(input.referenceFiles)
      : [];
    const generationContext: CurrentProjectContext = {
      ...contextForChat(projectContext, "Assets"),
      selectionPaths: [
        "notes/asset-index.md",
        "assets/original",
        "assets/references/chat",
        "tmp/imagegen",
      ],
    };

    clearProjectAssetGenerationFeedback();

    const documentAfterTurn = await submitCodexTurn({
      context: generationContext,
      forceNewConversation: true,
      sentAttachments: [...sourceAttachments, ...referenceAttachments],
      userRequest: buildProjectAssetGenerationCodexRequest(input),
    });

    updateProjectAssetGenerationFeedback(documentAfterTurn, previousAssetIds);
  }

  async function saveReferenceFilesForGeneration(files: File[]) {
    if (!projectContext || files.length === 0) {
      return [];
    }

    setIsSavingAttachments(true);

    try {
      const selectedFiles = files.slice(0, PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT);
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
        ),
        "reference"
      );

      return result.attachments;
    } finally {
      setIsSavingAttachments(false);
    }
  }

  async function handleProjectDocumentChange(document: NepalProjectDocument) {
    if (!projectContext) {
      return;
    }

    setCurrentProjectDocument(document);

    try {
      await window.nepal.writeProject(projectContext.projectId, document);
    } catch (error) {
      addAssistantMessage(formatError(error, "保存项目设置失败。"));
      await reloadProjectData(projectContext.projectId);
    }
  }

  function handlePageChange(nextPage: Page) {
    const currentDocument = projectDocumentRef.current;

    if (!currentDocument) {
      return;
    }

    void handleProjectDocumentChange({
      ...currentDocument,
      pages: currentDocument.pages.map((candidate) =>
        candidate.id === nextPage.id ? nextPage : candidate
      ),
      updatedAt: new Date().toISOString(),
    });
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

  function clearProjectAssetGenerationFeedback() {
    setRecentGeneratedAssetId(null);
    setProjectAssetGenerationWarning(null);
  }

  function updateProjectAssetGenerationFeedback(
    documentAfterTurn: NepalProjectDocument | null,
    previousAssetIds: Set<string>
  ) {
    if (!documentAfterTurn) {
      setProjectAssetGenerationWarning(
        "生成流程没有完成，项目素材库暂时没有新增素材。请查看右侧 Codex 消息后重试。"
      );
      return;
    }

    const generatedAsset = findNewestGeneratedVisualAsset(
      documentAfterTurn.assets,
      previousAssetIds
    );

    if (generatedAsset) {
      setRecentGeneratedAssetId(generatedAsset.id);
      setProjectAssetGenerationWarning(null);
      return;
    }

    setProjectAssetGenerationWarning(
      "图片可能已经生成，但还没有登记进入项目素材库。请检查右侧 Codex 是否完成 registerGeneratedProjectAsset、registerGeneratedProjectAssets 或 registerGeneratedAssetVariant。"
    );
  }

  const workbenchValue: WorkbenchContextValue = {
    activeConversationId,
    activeTab,
    attachments,
    conversations,
    draft,
    isBootstrapping,
    isProjectLoading,
    isRunning,
    isSavingAttachments,
    messages,
    chatPanelState,
    progressEvents,
    projectContext,
    projectDocument,
    projectNotes,
    recentGeneratedAssetId,
    projectAssetGenerationWarning,
    workspaceError,
    onAddAttachments: (files) => void handleAddAttachments(files),
    onAddProjectAssetAttachments: (files) =>
      void handleAddAttachments(files, "project-asset"),
    onChatPanelStateChange: handleChatPanelStateChange,
    onCreateProject: handleCreateProject,
    onDraftChange: setDraft,
    onNewConversation: handleNewConversation,
    onOpenCodexJsonl: () => void handleOpenCodexJsonl(),
    onOpenProject: () => void handleOpenProject(),
    onRemoveAttachment: (attachmentId) =>
      setAttachments((currentAttachments) =>
        currentAttachments.filter(
          (attachment) => attachment.id !== attachmentId
        )
      ),
    onSelectConversation: (conversationId) =>
      void handleSelectConversation(conversationId),
    onSelectPage: handleSelectPreviewPage,
    onSelectTab: handleSelectTab,
    onSend: () => void handleSend(),
    onDismissProjectAssetGenerationWarning: () =>
      setProjectAssetGenerationWarning(null),
    deleteProjectAsset: handleProjectAssetDelete,
    requestProjectAssetVariant: handleRequestProjectAssetVariant,
    requestProjectAssetGeneration: handleRequestProjectAssetGeneration,
    writePage: handlePageChange,
    writeProjectDocument: (document) =>
      void handleProjectDocumentChange(document),
  };

  return (
    <main className="grid h-screen min-w-[var(--app-min-width)] grid-rows-[52px_1fr] overflow-hidden bg-background text-foreground">
      <AppHeader
        activeSurface={activeSurface}
        finishedPreviewButtonRef={finishedPreviewButtonRef}
        hasProject={Boolean(projectContext && projectDocument)}
        isPublishing={isPublishing}
        isProjectLoading={isProjectLoading}
        isRunning={isRunning}
        projectTitle={projectContext?.projectTitle ?? null}
        onCreateProject={handleCreateProject}
        onOpenFinishedPreview={handleOpenFinishedBookPreview}
        onOpenProject={() => void handleOpenProject()}
        onPublishProject={() => void handlePublishProject()}
        onSelectSurface={setActiveSurface}
        onStartCollect={handleNewConversation}
      />

      {activeSurface === "Library" ? (
        <AssetLibraryPage
          projectContext={projectContext}
          onProjectAssetAdded={handleProjectAssetAdded}
        />
      ) : (
        <WorkbenchProvider value={workbenchValue}>
          <BookWorkspacePage />
        </WorkbenchProvider>
      )}

      <CreateProjectDialog
        error={createProjectError}
        isCreating={isProjectLoading && isCreateProjectDialogOpen}
        open={isCreateProjectDialogOpen}
        onOpenChange={(open) => {
          setIsCreateProjectDialogOpen(open);
          if (open) {
            setCreateProjectError(null);
          }
        }}
        onSubmit={handleSubmitCreateProject}
      />

      {finishedBookSnapshot ? (
        <BookReaderOverlay
          key={finishedBookSnapshot.openedAt}
          document={finishedBookSnapshot.document}
          projectRootPath={finishedBookSnapshot.projectRootPath}
          projectTitle={finishedBookSnapshot.projectTitle}
          onClose={handleCloseFinishedBookPreview}
        />
      ) : null}
    </main>
  );
}

type FinishedBookPreviewSnapshot = {
  document: NepalProjectDocument;
  openedAt: number;
  projectRootPath: string;
  projectTitle: string;
};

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

function cloneProjectDocument(
  document: NepalProjectDocument
): NepalProjectDocument {
  if (typeof structuredClone === "function") {
    return structuredClone(document);
  }

  return JSON.parse(JSON.stringify(document)) as NepalProjectDocument;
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
  pageId: string | undefined,
  chatPanelState: NonNullable<ProjectWorkspaceState["chatPanel"]>
): ProjectWorkspaceState {
  return {
    currentTab,
    ...(pageId ? { pageId } : {}),
    ...(Object.keys(chatPanelState).length > 0
      ? { chatPanel: chatPanelState }
      : {}),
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
    currentTab: workspaceState?.currentTab ?? DEFAULT_WORKSPACE_TAB,
    ...(pageId ? { pageId } : {}),
    ...(workspaceState?.chatPanel ? { chatPanel: workspaceState.chatPanel } : {}),
  };
}

function areChatPanelStatesEqual(
  currentState: NonNullable<ProjectWorkspaceState["chatPanel"]>,
  nextState: NonNullable<ProjectWorkspaceState["chatPanel"]>
) {
  return (
    currentState.width === nextState.width &&
    currentState.collapsed === nextState.collapsed
  );
}

function selectionPathsForTab(tab: WorkspaceTab) {
  switch (tab) {
    case "Memory":
      return ["notes/brief.md"];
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

function stripAttachmentPreviewUrls(attachments: ChatImageAttachment[]) {
  return attachments.map(({ id, type, mode, assetId, name, mimeType, size, path, exif }) => ({
    id,
    type,
    ...(mode ? { mode } : {}),
    ...(assetId ? { assetId } : {}),
    name,
    mimeType,
    size,
    path,
    ...(exif ? { exif } : {}),
  }));
}

export function buildAssetVariantCodexRequest(
  input: Parameters<WorkbenchContextValue["requestProjectAssetVariant"]>[0]
) {
  return [
    "请使用 nepal-memory-asset-variants skill，把项目素材生成机关友好的派生道具。",
    "源图已经作为本轮图片附件提供；具体生成、保存、透明抠图和登记流程以该 skill 为准。recipe 是通用视觉变体建议，不要因为 target 是某个 slot 就把该 slot 的外观或硬件生成进图片。",
    "",
    "输入：",
    `- sourceAssetId: ${input.sourceAssetId}`,
    `- recipeId: ${input.recipeId}`,
    input.target
      ? `- target: pageId=${input.target.pageId}, slotId=${input.target.slotId}`
      : "- target: 无，只创建派生素材，不绑定机关",
    input.decorationTarget
      ? [
          `- decorationTarget: pageId=${input.decorationTarget.pageId}, kind=${input.decorationTarget.kind}`,
          input.decorationTarget.anchor
            ? `- decorationAnchor: ${JSON.stringify(input.decorationTarget.anchor)}`
            : "- decorationAnchor: 整页",
          input.decorationTarget.placement
            ? `- decorationPlacement: ${JSON.stringify(input.decorationTarget.placement)}`
            : "- decorationPlacement: 使用登记工具默认位置",
        ].join("\n")
      : "- decorationTarget: 无",
    "",
    "边界：不要在 Electron 或 Node 里直接调用 OpenAI Images API；生成图只作为视觉道具，不作为事实来源。",
    "保存：image_gen 输出必须先复制或移动到项目内 tmp/imagegen/，registerGeneratedAssetVariant 的 generatedFilePath 只能传 tmp/imagegen/...；不要直接写 assets/generated。",
    "长命令：如果 exec_command 返回 process running with session ID，必须继续 poll 到命令退出，不能停在半路。",
    "完成标准：必须拿到 registerGeneratedAssetVariant 返回的 asset id；没有 register 成功前，不要说已经加入当前项目素材库。",
    "页面：如果传入 decorationTarget，请在 registerGeneratedAssetVariant 时一并传入，让登记工具把生成素材作为页面装饰贴上；不要手改 project.json。",
    "如确实需要额外改页面文案或结构，必须使用 app tools 的页面写入流程。",
  ].join("\n");
}

export function buildProjectAssetGenerationCodexRequest(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
) {
  const imagePrompt = buildProjectAssetImagePrompt(input);
  const metadataPlan = buildProjectAssetGenerationMetadataPlan(input);

  return [
    "请使用 nepal-memory-asset-variants skill 的“项目生成素材”流程，为当前记忆书生成一个 AI 派生视觉素材。",
    "本轮已经给出最终 image_gen prompt 和登记 metadata；不要再调用 prepareProjectAssetGeneration。",
    "",
    "图片生成 prompt：",
    imagePrompt,
    "",
    "登记 metadata（不含 prompt）：",
    metadataPlan,
    "",
    "流程：直接调用 image_gen；把最终文件保存到当前项目 tmp/imagegen/；按 skill 判断单张或批量登记。",
    "登记：按 skill 选择 registerGeneratedProjectAsset 或 registerGeneratedProjectAssets；登记时把上面的图片生成 prompt 原文作为 prompt 字段传入。未拿到登记工具返回的 asset id 前，不要说已经加入当前项目素材库。",
  ].join("\n");
}

function buildProjectAssetImagePrompt(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
) {
  const outputCapability = input.outputCapability ?? inferProjectAssetCapability(input);
  const sourceGuidance = [
    input.sourceAssetIds?.length
      ? "Use the attached project-asset images as source visuals to preserve the user's selected subject."
      : "",
    input.referenceFiles?.length
      ? "Use the attached reference images only for style, palette, material, shape, or portrait guidance; do not treat them as memory evidence."
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  return [
    "Create the requested AI-derived visual asset or asset set for a handmade digital memory book.",
    `User request: ${input.userRequest}`,
    input.title ? `Asset title intent: ${input.title}.` : "",
    sourceGuidance ||
      "If images are attached, use them only as visual references for the requested asset.",
    projectAssetCapabilityPromptHint(outputCapability),
    "For stickers, stamps, postmarks, magnets, and cutout-like assets: do not require a transparent background. Instead make a clean cutout-ready object on a simple light or single-color background, with crisp outer contour, generous padding, and no busy surroundings, so a later matting/cutout step can isolate it.",
    "Avoid readable text, dates, names, logos, watermarks, official document marks, UI, page hardware, and invented private memory facts. Nepal Studio will add editable text later.",
  ]
    .filter(Boolean)
    .join(" ");
}

function buildProjectAssetGenerationMetadataPlan(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
) {
  const outputCapability = input.outputCapability ?? inferProjectAssetCapability(input);
  const metadata = {
    userRequest: input.userRequest,
    sourceAssetIds: input.sourceAssetIds ?? [],
    referenceFiles:
      input.referenceFiles?.map((file) => file.name || "image") ?? [],
    title: input.title || "由登记工具推断",
    outputCapability,
  };

  return JSON.stringify(metadata, null, 2);
}

function inferProjectAssetCapability(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
): AssetCapability {
  const text = `${input.userRequest} ${input.title ?? ""}`.toLowerCase();

  if (/(background|scene|texture|paper|背景|纹理|底纸|信纸|场景)/u.test(text)) {
    return "background-scene";
  }

  if (/(magnet|冰箱贴)/u.test(text)) {
    return "magnet-card";
  }

  if (/(stamp|postmark|postage|邮票|邮戳|纪念章)/u.test(text)) {
    return "stamp";
  }

  if (/(card|label|卡片|标签)/u.test(text)) {
    return "label-card";
  }

  return "transparent-cutout";
}

function projectAssetCapabilityPromptHint(capability: AssetCapability) {
  switch (capability) {
    case "background-scene":
      return "Make it a complete rectangular background or paper texture suitable for page placement.";
    case "magnet-card":
      return "Make it feel like a chunky handmade fridge magnet or small framed keepsake.";
    case "stamp":
      return "Make it a fictional decorative stamp, postmark, or postage-inspired keepsake, clearly not an official postal item.";
    case "label-card":
      return "Make it a small handmade label card or decorative paper card.";
    default:
      return "Make it a standalone decorative object with a clear silhouette and handmade paper or marker texture.";
  }
}

function currentAssetIds(projectDocument: NepalProjectDocument | null) {
  return new Set((projectDocument?.assets ?? []).map((asset) => asset.id));
}

function findNewestGeneratedVisualAsset(
  assets: Asset[],
  previousAssetIds: Set<string>
) {
  return [...assets]
    .reverse()
    .find(
      (asset) =>
        asset.origin === "ai" &&
        Boolean(asset.file?.path) &&
        !previousAssetIds.has(asset.id)
    );
}

function projectAssetAttachmentForImageGeneration(
  projectDocument: NepalProjectDocument | null,
  sourceAssetId: string
): ChatImageAttachment {
  const sourceAsset = projectDocument?.assets.find(
    (asset) => asset.id === sourceAssetId
  );

  if (!sourceAsset?.file) {
    throw new Error("找不到用于生成的源图片素材。");
  }

  return {
    id: `asset-variant-source-${sourceAsset.id}`,
    type: "image",
    mode: "project-asset",
    assetId: sourceAsset.id,
    name: assetAttachmentName(sourceAsset),
    mimeType: sourceAsset.file.mimeType,
    size: sourceAsset.file.sizeBytes ?? 0,
    path: sourceAsset.file.path,
    ...(sourceAsset.file.exif ? { exif: sourceAsset.file.exif } : {}),
  };
}

function assetAttachmentName(asset: Asset) {
  const pathName = asset.file?.path.split("/").pop();

  return pathName || `${asset.id}.png`;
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
