import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { RunProgressEvent } from "@shared/types/chat";

type TaskProgressCardProps = {
  events: RunProgressEvent[];
};

export function TaskProgressCard({ events }: TaskProgressCardProps) {
  const visibleEvents = events.slice(-4);
  const currentEvent = visibleEvents[visibleEvents.length - 1];
  const historyEvents = visibleEvents.slice(0, -1);

  return (
    <article className="grid min-w-0 max-w-[86%] justify-self-start gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs leading-5 shadow-sm">
      <div className="grid min-w-0 grid-cols-[16px_1fr] gap-2">
        <Loader2
          className="mt-0.5 size-3.5 animate-spin text-muted-foreground"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1">
            <span className="flex-none font-medium text-foreground">
              Codex 正在处理
            </span>
            {currentEvent ? (
              <>
                <span className="flex-none text-muted-foreground" aria-hidden="true">
                  ·
                </span>
                <span className="min-w-0 truncate text-muted-foreground">
                  {currentEvent.title}
                </span>
              </>
            ) : null}
          </div>
          {currentEvent?.detail ? (
            <div className="line-clamp-2 break-words text-muted-foreground [overflow-wrap:anywhere]">
              {currentEvent.detail}
            </div>
          ) : null}
        </div>
      </div>
      {historyEvents.length > 0 ? (
        <div className="grid gap-1.5 border-t border-border/70 pt-2">
          {historyEvents.map((event) => (
            <div
              className="grid min-w-0 grid-cols-[16px_1fr] gap-2"
              key={event.id}
            >
              <ProgressIcon status={event.status} />
              <div className="min-w-0">
                <div className="truncate text-foreground">{event.title}</div>
                {event.detail ? (
                  <div className="line-clamp-2 break-words text-muted-foreground [overflow-wrap:anywhere]">
                    {event.detail}
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function ProgressIcon({ status }: { status: RunProgressEvent["status"] }) {
  if (status === "failed") {
    return (
      <AlertCircle
        className="mt-0.5 size-3.5 text-destructive"
        aria-hidden="true"
      />
    );
  }

  if (status === "completed") {
    return (
      <CheckCircle2
        className="mt-0.5 size-3.5 text-primary"
        aria-hidden="true"
      />
    );
  }

  return (
    <Loader2
      className={cn("mt-0.5 size-3.5 animate-spin text-muted-foreground")}
      aria-hidden="true"
    />
  );
}
