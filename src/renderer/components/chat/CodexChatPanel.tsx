import { useState } from "react";
import { FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ChatComposer } from "./ChatComposer";
import { ChatHistoryPopover } from "./ChatHistoryPopover";
import { ChatMessageList } from "./ChatMessageList";
import type {
  ChatImageAttachment,
  ChatMessage,
  ContextChipSummary,
  ConversationSummary,
  CurrentProjectContext,
  RunProgressEvent,
} from "@shared/types/chat";

type CodexChatPanelProps = {
  activeConversationId: string | null;
  attachments: ChatImageAttachment[];
  chips: ContextChipSummary[];
  conversations: ConversationSummary[];
  draft: string;
  isBootstrapping: boolean;
  isRunning: boolean;
  isSavingAttachments: boolean;
  messages: ChatMessage[];
  progressEvents: RunProgressEvent[];
  projectContext: CurrentProjectContext | null;
  onAddAttachments: (files: File[]) => void | Promise<void>;
  onDraftChange: (draft: string) => void;
  onNewConversation: () => void;
  onOpenCodexJsonl: () => void;
  onRemoveAttachment: (attachmentId: string) => void;
  onRemoveChip: (chipId: string) => void;
  onRestoreRun: (runId: string) => void;
  onSelectConversation: (conversationId: string) => void;
  onSend: () => void;
};

export function CodexChatPanel({
  activeConversationId,
  attachments,
  chips,
  conversations,
  draft,
  isBootstrapping,
  isRunning,
  isSavingAttachments,
  messages,
  progressEvents,
  projectContext,
  onAddAttachments,
  onDraftChange,
  onNewConversation,
  onOpenCodexJsonl,
  onRemoveAttachment,
  onRemoveChip,
  onRestoreRun,
  onSelectConversation,
  onSend,
}: CodexChatPanelProps) {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const disabled = isBootstrapping || !projectContext;
  const activeConversation =
    conversations.find((conversation) => conversation.id === activeConversationId) ??
    null;
  const canOpenCodexJsonl =
    Boolean(activeConversation?.codexSessionPath ?? activeConversation?.codexThreadId) &&
    !disabled;

  return (
    <TooltipProvider>
      <aside className="grid h-full min-h-0 min-w-0 overflow-hidden border-l border-border bg-sidebar">
        <div className="grid h-full min-h-0 min-w-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-3 overflow-hidden p-4">
          <header className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <h2 className="m-0 truncate text-base font-semibold tracking-normal">
                Codex 对话
              </h2>
              <span className="max-w-28 truncate rounded-md border border-border bg-background px-1.5 py-0.5 text-xs text-muted-foreground">
                {contextHint(projectContext)}
              </span>
            </div>
            <div className="flex flex-none items-center gap-1">
              <ChatHistoryPopover
                conversations={conversations}
                activeConversationId={activeConversationId}
                isOpen={isHistoryOpen}
                onOpenChange={setIsHistoryOpen}
                onSelectConversation={onSelectConversation}
              />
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
            messages={messages}
            progressEvents={progressEvents}
            isRunning={isRunning}
            onRestoreRun={onRestoreRun}
          />

          <ChatComposer
            attachments={attachments}
            chips={chips}
            disabled={disabled}
            draft={draft}
            isRunning={isRunning}
            isSavingAttachments={isSavingAttachments}
            onAddAttachments={onAddAttachments}
            onDraftChange={onDraftChange}
            onRemoveAttachment={onRemoveAttachment}
            onRemoveChip={onRemoveChip}
            onSend={onSend}
          />
        </div>
      </aside>
    </TooltipProvider>
  );
}

function contextHint(context: CurrentProjectContext | null) {
  if (!context) {
    return "正在打开项目";
  }

  switch (context.currentTab) {
    case "Memory":
      return "记忆";
    case "Assets":
      return "素材";
    case "Arrangement":
      return "编排";
  }
}
