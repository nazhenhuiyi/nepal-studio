import { useState } from "react";
import { FileText, PanelRightClose, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { ChatComposer } from "./ChatComposer";
import { ChatHistoryPopover } from "./ChatHistoryPopover";
import { ChatMessageList } from "./ChatMessageList";
import type {
  ChatImageAttachment,
  ChatMessage,
  ConversationSummary,
  CurrentProjectContext,
  RunProgressEvent,
} from "@shared/types/chat";

type CodexChatPanelProps = {
  activeConversationId: string | null;
  allowImageAttachments?: boolean;
  attachments: ChatImageAttachment[];
  acceptedImageMimeTypes?: readonly string[];
  allowProjectAssetAttachments?: boolean;
  conversations: ConversationSummary[];
  draft: string;
  composerFooterHint?: string;
  composerPlaceholder?: string;
  isBootstrapping: boolean;
  isAvailable?: boolean;
  isRunning: boolean;
  isSavingAttachments: boolean;
  messages: ChatMessage[];
  progressEvents: RunProgressEvent[];
  projectContext: CurrentProjectContext | null;
  showLeftBorder?: boolean;
  showCodexJsonlButton?: boolean;
  title?: string;
  onAddAttachments: (files: File[]) => void | Promise<void>;
  onAddProjectAssetAttachments?: (files: File[]) => void | Promise<void>;
  onCollapse?: () => void;
  onDraftChange: (draft: string) => void;
  onNewConversation: () => void;
  onOpenCodexJsonl: () => void;
  onRemoveAttachment: (attachmentId: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onSend: () => void;
};

export function CodexChatPanel({
  activeConversationId,
  allowImageAttachments,
  allowProjectAssetAttachments,
  attachments,
  acceptedImageMimeTypes,
  conversations,
  composerFooterHint,
  composerPlaceholder,
  draft,
  isBootstrapping,
  isAvailable,
  isRunning,
  isSavingAttachments,
  messages,
  progressEvents,
  projectContext,
  showLeftBorder = true,
  showCodexJsonlButton = true,
  title = "Codex 对话",
  onAddAttachments,
  onAddProjectAssetAttachments,
  onCollapse,
  onDraftChange,
  onNewConversation,
  onOpenCodexJsonl,
  onRemoveAttachment,
  onSelectConversation,
  onSend,
}: CodexChatPanelProps) {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const disabled = isBootstrapping || !(isAvailable ?? Boolean(projectContext));
  const activeConversation =
    conversations.find((conversation) => conversation.id === activeConversationId) ??
    null;
  const canOpenCodexJsonl =
    Boolean(activeConversation?.codexSessionPath ?? activeConversation?.codexThreadId) &&
    !disabled;

  return (
    <TooltipProvider>
      <aside
        className={cn(
          "grid h-full min-h-0 min-w-0 overflow-hidden bg-sidebar",
          showLeftBorder && "border-l border-border"
        )}
      >
        <div className="grid h-full min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-3 overflow-hidden p-4">
          <header className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="m-0 truncate text-base font-semibold tracking-normal">
                {title}
              </h2>
            </div>
            <div className="flex flex-none items-center gap-1">
              {onCollapse ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="收起 Codex 对话"
                      onClick={onCollapse}
                    >
                      <PanelRightClose aria-hidden="true" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">收起 Codex 对话</TooltipContent>
                </Tooltip>
              ) : null}
              <ChatHistoryPopover
                conversations={conversations}
                activeConversationId={activeConversationId}
                isOpen={isHistoryOpen}
                onOpenChange={setIsHistoryOpen}
                onSelectConversation={onSelectConversation}
              />
              {showCodexJsonlButton ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="打开 Codex JSONL"
                      disabled={!canOpenCodexJsonl}
                      onClick={onOpenCodexJsonl}
                    >
                      <FileText aria-hidden="true" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">打开 Codex JSONL</TooltipContent>
                </Tooltip>
              ) : null}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="新建对话"
                    disabled={disabled || isRunning}
                    onClick={onNewConversation}
                  >
                    <Plus aria-hidden="true" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">新建对话</TooltipContent>
              </Tooltip>
            </div>
          </header>

          <ChatMessageList
            conversationId={activeConversationId}
            messages={messages}
            progressEvents={progressEvents}
            isRunning={isRunning}
          />

          <ChatComposer
            allowImageAttachments={allowImageAttachments}
            allowProjectAssetAttachments={allowProjectAssetAttachments}
            attachments={attachments}
            acceptedImageMimeTypes={acceptedImageMimeTypes}
            disabled={disabled}
            draft={draft}
            footerHint={composerFooterHint}
            isRunning={isRunning}
            isSavingAttachments={isSavingAttachments}
            placeholder={composerPlaceholder}
            onAddAttachments={onAddAttachments}
            onAddProjectAssetAttachments={onAddProjectAssetAttachments}
            onDraftChange={onDraftChange}
            onRemoveAttachment={onRemoveAttachment}
            onSend={onSend}
          />
        </div>
      </aside>
    </TooltipProvider>
  );
}
