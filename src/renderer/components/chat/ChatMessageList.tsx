import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Code2 } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { ChangedFilesReceipt } from "./ChangedFilesReceipt";
import { TaskProgressCard } from "./TaskProgressCard";
import type { ChatMessage, RunProgressEvent } from "@shared/types/chat";

type ChatMessageListProps = {
  conversationId: string | null;
  messages: ChatMessage[];
  progressEvents: RunProgressEvent[];
  isRunning: boolean;
};

export function ChatMessageList({
  conversationId,
  messages,
  progressEvents,
  isRunning,
}: ChatMessageListProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const shouldStickToBottomRef = useRef(true);
  const isPassiveScrollRef = useRef(false);
  const userScrollIntentRef = useRef(false);
  const [scrollMode, setScrollMode] = useState<"active" | "passive">("passive");
  const [isAtBottom, setIsAtBottom] = useState(true);

  const scrollToBottom = useCallback(() => {
    const container = scrollContainerRef.current;

    if (!container) {
      return;
    }

    isPassiveScrollRef.current = true;
    container.scrollTop = container.scrollHeight;
    requestAnimationFrame(() => {
      const latestContainer = scrollContainerRef.current;

      if (!latestContainer) {
        isPassiveScrollRef.current = false;
        return;
      }

      latestContainer.scrollTop = latestContainer.scrollHeight;
      requestAnimationFrame(() => {
        isPassiveScrollRef.current = false;
        setIsAtBottom(isScrollAtBottom(latestContainer));
      });
    });
  }, []);

  useLayoutEffect(() => {
    shouldStickToBottomRef.current = true;
    userScrollIntentRef.current = false;
    setScrollMode("passive");
    scrollToBottom();
  }, [conversationId, scrollToBottom]);

  useLayoutEffect(() => {
    if (shouldStickToBottomRef.current) {
      scrollToBottom();
    }
  }, [isRunning, messages, progressEvents, scrollToBottom]);

  useLayoutEffect(() => {
    const container = scrollContainerRef.current;
    const content = contentRef.current;

    if (!container || !content || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(() => {
      if (shouldStickToBottomRef.current) {
        scrollToBottom();
      }
    });

    observer.observe(container);
    observer.observe(content);
    scrollToBottom();
    return () => observer.disconnect();
  }, [scrollToBottom]);

  function markUserScrollIntent() {
    userScrollIntentRef.current = true;
  }

  function handleScroll() {
    const container = scrollContainerRef.current;

    if (!container) {
      return;
    }

    const nextIsAtBottom = isScrollAtBottom(container);

    setIsAtBottom(nextIsAtBottom);

    if (isPassiveScrollRef.current) {
      if (nextIsAtBottom) {
        shouldStickToBottomRef.current = true;
        setScrollMode("passive");
      }
      return;
    }

    if (userScrollIntentRef.current) {
      shouldStickToBottomRef.current = nextIsAtBottom;
      setScrollMode(nextIsAtBottom ? "passive" : "active");
      if (nextIsAtBottom) {
        userScrollIntentRef.current = false;
      }
      return;
    }

    if (nextIsAtBottom) {
      shouldStickToBottomRef.current = true;
      setScrollMode("passive");
    }
  }

  return (
    <div
      ref={scrollContainerRef}
      className="grid h-full min-h-0 min-w-0 content-start gap-3 overflow-x-hidden overflow-y-auto overscroll-contain px-1 py-1 pr-2"
      aria-live="polite"
      data-at-bottom={isAtBottom ? "true" : "false"}
      data-scroll-mode={scrollMode}
      onKeyDown={(event) => {
        if (isScrollIntentKey(event.key)) {
          markUserScrollIntent();
        }
      }}
      onPointerDown={markUserScrollIntent}
      onScroll={handleScroll}
      onTouchStart={markUserScrollIntent}
      onWheel={markUserScrollIntent}
    >
      <div ref={contentRef} className="grid min-w-0 content-start gap-3">
        {messages.length > 0 ? (
          messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
            />
          ))
        ) : (
          <div className="grid min-h-[220px] place-items-center text-sm font-medium text-muted-foreground">
            从一句想法开始
          </div>
        )}
        {isRunning ? <TaskProgressCard events={progressEvents} /> : null}
      </div>
    </div>
  );
}

function isScrollAtBottom(container: HTMLElement) {
  return container.scrollHeight - container.scrollTop - container.clientHeight <= 24;
}

function isScrollIntentKey(key: string) {
  return [
    "ArrowDown",
    "ArrowUp",
    "End",
    "Home",
    "PageDown",
    "PageUp",
    " ",
  ].includes(key);
}

function MessageBubble({
  message,
}: {
  message: ChatMessage;
}) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn(
        "grid min-w-0 max-w-[86%] gap-1.5",
        isUser ? "justify-self-end" : "justify-self-start"
      )}
    >
      {message.contextTags?.length ? <MessageContextTags message={message} /> : null}
      <article
        className={cn(
          "min-w-0 max-w-full rounded-lg px-3 py-2 text-sm leading-6 shadow-sm",
          isUser
            ? "border border-primary/20 bg-background text-foreground"
            : "border border-border bg-card text-card-foreground"
        )}
      >
        {message.content.trim() ? (
          <p className="m-0 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
            {message.content}
          </p>
        ) : null}
        {message.attachments?.length ? (
          <div className="mt-2 grid min-w-0 grid-cols-2 gap-2">
            {message.attachments.map((attachment) => (
              <div
                key={attachment.id}
                className="aspect-square min-w-0 overflow-hidden rounded-md border border-border bg-muted"
              >
                {attachment.url ? (
                  <img
                    src={attachment.url}
                    alt={`附件 ${attachment.name}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="grid h-full w-full place-items-center px-2 text-center text-xs text-muted-foreground">
                    {attachment.name}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : null}
      </article>
      {!isUser ? (
        <ChangedFilesReceipt
          changedFiles={message.changedFiles ?? []}
        />
      ) : null}
    </div>
  );
}

function MessageContextTags({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex flex-wrap gap-1.5", isUser ? "justify-end" : "justify-start")}>
      {message.contextTags?.map((tag, index) => (
        <Popover key={`${tag.type}-${index}`}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex max-w-full items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-1 text-xs leading-none text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
              aria-label={`查看 ${tag.label}`}
            >
              <Code2 className="size-3" aria-hidden="true" />
              <span className="truncate">{tag.label}</span>
            </button>
          </PopoverTrigger>
          <PopoverContent
            align={isUser ? "end" : "start"}
            className="max-h-[320px] w-[360px] overflow-auto p-0"
            side="bottom"
          >
            <div className="border-b border-border px-3 py-2 text-xs font-medium text-foreground">
              {tag.label}
            </div>
            <pre className="m-0 whitespace-pre-wrap break-words p-3 font-mono text-[0.7rem] leading-5 text-muted-foreground [overflow-wrap:anywhere]">
              {tag.content}
            </pre>
          </PopoverContent>
        </Popover>
      ))}
    </div>
  );
}
