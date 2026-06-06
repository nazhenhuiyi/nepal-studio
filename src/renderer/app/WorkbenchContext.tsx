import {
  createContext,
  useContext,
} from "react";
import type {
  AssetCapability,
  ChatImageAttachment,
  ChatMessage,
  ConversationSummary,
  CurrentProjectContext,
  DeleteProjectAssetResult,
  NepalProjectDocument,
  Page,
  PageDecorationAnchor,
  PageDecorationKind,
  PageLayoutPlacement,
  ProjectNotes,
  ProjectWorkspaceState,
  RunProgressEvent,
  WorkspaceTab,
} from "@shared/types";

export type RequestProjectAssetVariantInput = {
  decorationTarget?: {
    anchor?: PageDecorationAnchor;
    kind: Exclude<PageDecorationKind, "tape">;
    pageId: string;
    placement?: PageLayoutPlacement;
  };
  outputCapability: AssetCapability;
  sourceAssetId: string;
  target?: {
    pageId: string;
    slotId: string;
  };
  title: string;
  userRequest: string;
};

export type RequestProjectAssetGenerationInput = {
  outputCapability?: AssetCapability;
  referenceFiles?: File[];
  sourceAssetIds?: string[];
  title?: string;
  transparentBackground?: boolean;
  userRequest: string;
};

export type WorkbenchContextValue = {
  activeConversationId: string | null;
  activeTab: WorkspaceTab;
  attachments: ChatImageAttachment[];
  conversations: ConversationSummary[];
  draft: string;
  isBootstrapping: boolean;
  isProjectLoading: boolean;
  isRunning: boolean;
  isSavingAttachments: boolean;
  messages: ChatMessage[];
  progressEvents: RunProgressEvent[];
  projectContext: CurrentProjectContext | null;
  projectDocument: NepalProjectDocument | null;
  projectNotes: ProjectNotes;
  recentGeneratedAssetId: string | null;
  projectAssetGenerationWarning: string | null;
  chatPanelState: NonNullable<ProjectWorkspaceState["chatPanel"]>;
  workspaceError: string | null;
  onAddAttachments: (files: File[]) => void | Promise<void>;
  onAddProjectAssetAttachments: (files: File[]) => void | Promise<void>;
  onChatPanelStateChange: (
    chatPanelState: NonNullable<ProjectWorkspaceState["chatPanel"]>
  ) => void;
  onCreateProject: () => void;
  onDraftChange: (draft: string) => void;
  onNewConversation: () => void;
  onOpenCodexJsonl: () => void;
  onOpenProject: () => void;
  onRemoveAttachment: (attachmentId: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onSelectPage: (pageId: string | undefined) => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onSend: () => void;
  onDismissProjectAssetGenerationWarning: () => void;
  deleteProjectAsset: (assetId: string) => Promise<DeleteProjectAssetResult>;
  requestProjectAssetVariant: (
    input: RequestProjectAssetVariantInput
  ) => Promise<void>;
  requestProjectAssetGeneration: (
    input: RequestProjectAssetGenerationInput
  ) => Promise<void>;
  writePage: (page: Page) => void;
  writeProjectDocument: (document: NepalProjectDocument) => void;
};

export const WorkbenchContext = createContext<WorkbenchContextValue | null>(
  null
);

export function useWorkbench() {
  const context = useContext(WorkbenchContext);

  if (!context) {
    throw new Error("useWorkbench must be used within WorkbenchProvider.");
  }

  return context;
}

export function useWorkbenchProjectSelection() {
  const {
    isProjectLoading,
    onCreateProject,
    onOpenProject,
    projectContext,
    workspaceError,
  } = useWorkbench();

  return {
    isProjectLoading,
    onCreateProject,
    onOpenProject,
    projectContext,
    workspaceError,
  };
}

export function useWorkbenchNavigation() {
  const {
    activeTab,
    isRunning,
    isSavingAttachments,
    onAddProjectAssetAttachments,
    onDismissProjectAssetGenerationWarning,
    onNewConversation,
    onSelectPage,
    onSelectTab,
    projectContext,
    projectDocument,
    projectNotes,
    projectAssetGenerationWarning,
    recentGeneratedAssetId,
    requestProjectAssetGeneration,
    requestProjectAssetVariant,
  } = useWorkbench();

  return {
    activeTab,
    isRunning,
    isSavingAttachments,
    onAddProjectAssetAttachments,
    onDismissProjectAssetGenerationWarning,
    onSelectPage,
    onSelectTab,
    onStartDraft: onNewConversation,
    projectAssetGenerationWarning,
    projectContext,
    projectDocument,
    projectNotes,
    recentGeneratedAssetId,
    requestProjectAssetGeneration,
    requestProjectAssetVariant,
    selectedPageId: projectContext?.pageId,
  };
}

export function useWorkbenchPreview() {
  const {
    activeTab,
    deleteProjectAsset,
    onAddProjectAssetAttachments,
    onSelectPage,
    projectContext,
    projectDocument,
    projectNotes,
    recentGeneratedAssetId,
    projectAssetGenerationWarning,
    requestProjectAssetGeneration,
    requestProjectAssetVariant,
    isRunning,
    isSavingAttachments,
    onDismissProjectAssetGenerationWarning,
    writeProjectDocument,
  } = useWorkbench();

  return {
    activeTab,
    deleteProjectAsset,
    onAddProjectAssetAttachments,
    onSelectPage,
    projectContext,
    projectDocument,
    projectNotes,
    recentGeneratedAssetId,
    projectAssetGenerationWarning,
    requestProjectAssetGeneration,
    requestProjectAssetVariant,
    isRunning,
    isSavingAttachments,
    onDismissProjectAssetGenerationWarning,
    selectedPageId: projectContext?.pageId,
    writeProjectDocument,
  };
}

export function useWorkbenchChat() {
  const {
    activeConversationId,
    attachments,
    conversations,
    draft,
    isBootstrapping,
    isRunning,
    isSavingAttachments,
    messages,
    chatPanelState,
    onChatPanelStateChange,
    onAddAttachments,
    onAddProjectAssetAttachments,
    onDraftChange,
    onNewConversation,
    onOpenCodexJsonl,
    onRemoveAttachment,
    onSelectConversation,
    onSend,
    progressEvents,
    projectContext,
  } = useWorkbench();

  return {
    activeConversationId,
    attachments,
    conversations,
    draft,
    isBootstrapping,
    isRunning,
    isSavingAttachments,
    messages,
    chatPanelState,
    onChatPanelStateChange,
    progressEvents,
    projectContext,
    onAddAttachments,
    onAddProjectAssetAttachments,
    onDraftChange,
    onNewConversation,
    onOpenCodexJsonl,
    onRemoveAttachment,
    onSelectConversation,
    onSend,
  };
}

export function useWorkbenchDocumentWriter() {
  const {
    requestProjectAssetGeneration,
    requestProjectAssetVariant,
    writePage,
    writeProjectDocument,
  } = useWorkbench();

  return {
    requestProjectAssetGeneration,
    requestProjectAssetVariant,
    writePage,
    writeProjectDocument,
  };
}
