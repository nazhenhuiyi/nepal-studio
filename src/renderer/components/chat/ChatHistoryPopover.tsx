import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { ConversationSummary } from "@shared/types/chat";

type ChatHistoryPopoverProps = {
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSelectConversation: (conversationId: string) => void;
};

export function ChatHistoryPopover({
  conversations,
  activeConversationId,
  isOpen,
  onOpenChange,
  onSelectConversation,
}: ChatHistoryPopoverProps) {
  return (
    <div className="relative">
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="历史对话"
            aria-expanded={isOpen}
            aria-haspopup="menu"
            onClick={() => onOpenChange(!isOpen)}
          >
            <History aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">历史对话</TooltipContent>
      </Tooltip>
      {isOpen ? (
        <div
          className="absolute right-0 top-[calc(100%+8px)] z-30 grid max-h-[280px] w-[300px] gap-1 overflow-auto rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-md"
          role="menu"
          aria-label="历史对话"
        >
          {conversations.length > 0 ? (
            conversations.map((conversation) => {
              const isSelected = conversation.id === activeConversationId;

              return (
                <button
                  type="button"
                  className={cn(
                    "grid min-h-11 gap-0.5 rounded-md px-2.5 py-2 text-left text-xs outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50",
                    isSelected
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground"
                  )}
                  key={conversation.id}
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => {
                    onSelectConversation(conversation.id);
                    onOpenChange(false);
                  }}
                >
                  <span className="truncate font-medium text-foreground">
                    {conversation.title}
                  </span>
                  <span>{formatConversationTime(conversation.updatedAt)}</span>
                </button>
              );
            })
          ) : (
            <div
              className="grid min-h-16 place-items-center rounded-md px-3 text-xs text-muted-foreground"
              role="status"
            >
              还没有历史对话
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

function formatConversationTime(updatedAt: string) {
  const date = new Date(updatedAt);

  if (Number.isNaN(date.getTime())) {
    return "历史";
  }

  return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
