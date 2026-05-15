import { BookOpenText, FileText, FolderOpen } from "lucide-react";
import { CodexChatPanel } from "@/components/chat/CodexChatPanel";
import { Button } from "@/components/ui/button";
import { LeftSidebar } from "@/components/workbench/LeftSidebar";
import { PreviewPanel } from "@/components/workbench/PreviewPanel";
import type {
  ChatImageAttachment,
  ChatMessage,
  ConversationSummary,
  CurrentProjectContext,
  NepalProjectDocument,
  RunProgressEvent,
  WorkspaceTab,
} from "@shared/types";

type BookWorkspacePageProps = {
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
  workspaceError: string | null;
  onAddAttachments: (files: File[]) => void;
  onCreateProject: () => void;
  onDraftChange: (draft: string) => void;
  onNewConversation: () => void;
  onOpenCodexJsonl: () => void;
  onOpenProject: () => void;
  onProjectDocumentChange: (document: NepalProjectDocument) => void;
  onRemoveAttachment: (attachmentId: string) => void;
  onRestoreRun: (runId: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onSelectPage: (pageId: string | undefined) => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  onSend: () => void;
};

export function BookWorkspacePage({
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
  onAddAttachments,
  onCreateProject,
  onDraftChange,
  onNewConversation,
  onOpenCodexJsonl,
  onOpenProject,
  onProjectDocumentChange,
  onRemoveAttachment,
  onRestoreRun,
  onSelectConversation,
  onSelectPage,
  onSelectTab,
  onSend,
  progressEvents,
  projectContext,
  projectDocument,
  workspaceError,
}: BookWorkspacePageProps) {
  if (!projectContext) {
    return (
      <ProjectSelectionEmptyState
        error={workspaceError}
        isLoading={isProjectLoading}
        onCreate={onCreateProject}
        onOpen={onOpenProject}
      />
    );
  }

  return (
    <section className="grid min-h-0 grid-cols-[300px_minmax(0,1fr)_400px] overflow-hidden">
      <LeftSidebar
        activeTab={activeTab}
        isRunning={isRunning}
        onSelectPage={onSelectPage}
        onSelectTab={onSelectTab}
        onStartDraft={onNewConversation}
        projectDocument={projectDocument}
        selectedPageId={projectContext.pageId}
      />
      <PreviewPanel
        activeTab={activeTab}
        onSelectPage={onSelectPage}
        projectContext={projectContext}
        projectDocument={projectDocument}
        selectedPageId={projectContext.pageId}
        onProjectDocumentChange={onProjectDocumentChange}
      />
      <CodexChatPanel
        activeConversationId={activeConversationId}
        attachments={attachments}
        conversations={conversations}
        draft={draft}
        isBootstrapping={isBootstrapping}
        isRunning={isRunning}
        isSavingAttachments={isSavingAttachments}
        messages={messages}
        progressEvents={progressEvents}
        projectContext={projectContext}
        onAddAttachments={onAddAttachments}
        onDraftChange={onDraftChange}
        onNewConversation={onNewConversation}
        onOpenCodexJsonl={onOpenCodexJsonl}
        onRemoveAttachment={onRemoveAttachment}
        onRestoreRun={onRestoreRun}
        onSelectConversation={onSelectConversation}
        onSend={onSend}
      />
    </section>
  );
}

function ProjectSelectionEmptyState({
  error,
  isLoading,
  onCreate,
  onOpen,
}: {
  error: string | null;
  isLoading: boolean;
  onCreate: () => void;
  onOpen: () => void;
}) {
  return (
    <section className="grid min-h-0 place-items-center overflow-hidden bg-background p-6">
      <div className="grid w-full max-w-[520px] gap-5 rounded-lg border border-border bg-card p-6 shadow-sm">
        <div className="grid gap-2">
          <BookOpenText className="size-6 text-primary" aria-hidden="true" />
          <h2 className="m-0 text-lg font-semibold tracking-normal">
            选择一个记忆书项目
          </h2>
          <p className="m-0 text-sm leading-6 text-muted-foreground">
            数据目录：~/.nepal-studio
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button disabled={isLoading} onClick={onCreate}>
            <FileText aria-hidden="true" />
            新建项目
          </Button>
          <Button variant="outline" disabled={isLoading} onClick={onOpen}>
            <FolderOpen aria-hidden="true" />
            打开项目
          </Button>
        </div>

        {error ? (
          <p className="m-0 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
