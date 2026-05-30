import { CodexChatPanel } from "@/components/chat/CodexChatPanel";
import type {
  ChatImageAttachment,
  ChatMessage,
  ConversationSummary,
  CurrentProjectContext,
  RunProgressEvent,
} from "@shared/types/chat";

type AssetGenerationPanelProps = {
  acceptedImageMimeTypes?: readonly string[];
  activeConversationId: string | null;
  allowProjectAssetAttachments?: boolean;
  attachments: ChatImageAttachment[];
  composerFooterHint?: string;
  composerPlaceholder?: string;
  conversations: ConversationSummary[];
  draft: string;
  isAvailable?: boolean;
  isBootstrapping: boolean;
  isRunning: boolean;
  isSavingAttachments: boolean;
  messages: ChatMessage[];
  progressEvents: RunProgressEvent[];
  projectContext: CurrentProjectContext | null;
  showCodexJsonlButton?: boolean;
  title: string;
  onAddAttachments: (files: File[]) => void | Promise<void>;
  onDraftChange: (draft: string) => void;
  onNewConversation: () => void;
  onOpenCodexJsonl: () => void;
  onRemoveAttachment: (attachmentId: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onSend: () => void;
};

export function AssetGenerationPanel({
  acceptedImageMimeTypes,
  activeConversationId,
  allowProjectAssetAttachments = false,
  attachments,
  composerFooterHint,
  composerPlaceholder,
  conversations,
  draft,
  isAvailable = true,
  isBootstrapping,
  isRunning,
  isSavingAttachments,
  messages,
  progressEvents,
  projectContext,
  showCodexJsonlButton = false,
  title,
  onAddAttachments,
  onDraftChange,
  onNewConversation,
  onOpenCodexJsonl,
  onRemoveAttachment,
  onSelectConversation,
  onSend,
}: AssetGenerationPanelProps) {
  return (
    <CodexChatPanel
      acceptedImageMimeTypes={acceptedImageMimeTypes}
      activeConversationId={activeConversationId}
      allowProjectAssetAttachments={allowProjectAssetAttachments}
      attachments={attachments}
      composerFooterHint={composerFooterHint}
      composerPlaceholder={composerPlaceholder}
      conversations={conversations}
      draft={draft}
      isAvailable={isAvailable}
      isBootstrapping={isBootstrapping}
      isRunning={isRunning}
      isSavingAttachments={isSavingAttachments}
      messages={messages}
      progressEvents={progressEvents}
      projectContext={projectContext}
      showCodexJsonlButton={showCodexJsonlButton}
      title={title}
      onAddAttachments={onAddAttachments}
      onDraftChange={onDraftChange}
      onNewConversation={onNewConversation}
      onOpenCodexJsonl={onOpenCodexJsonl}
      onRemoveAttachment={onRemoveAttachment}
      onSelectConversation={onSelectConversation}
      onSend={onSend}
    />
  );
}
