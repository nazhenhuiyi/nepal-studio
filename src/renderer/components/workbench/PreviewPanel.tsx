import {
  BookOpenText,
  SquareStack,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { workspaceTabMetadata } from "./workspaceTabs";
import type { CurrentProjectContext, WorkspaceTab } from "@shared/types/chat";

type PreviewPanelProps = {
  activeTab: WorkspaceTab;
  projectContext: CurrentProjectContext | null;
};

export function PreviewPanel({ activeTab, projectContext }: PreviewPanelProps) {
  const copy = workspaceTabMetadata[activeTab];

  return (
    <section className="min-h-0 overflow-hidden bg-background p-6">
      <div className="grid h-full min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-5">
        <header className="flex items-start justify-between gap-4">
          <div className="grid min-w-0 gap-1">
            <p className="m-0 flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <SquareStack className="size-3.5" aria-hidden="true" />
              {copy.eyebrow}
            </p>
            <h2 className="m-0 truncate text-xl font-semibold tracking-normal">
              {copy.title}
            </h2>
          </div>
          <Badge variant="outline">{copy.status}</Badge>
        </header>

        <section className="grid min-h-0 place-items-center overflow-hidden rounded-lg border border-border bg-[color:var(--paper)] p-8">
          <div className="grid w-full max-w-[520px] gap-5">
            <div className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
              <div className="grid aspect-[4/5] grid-rows-[1fr_auto] bg-card">
                <div className="grid place-items-center bg-muted/45 p-8">
                  <div className="grid size-40 place-items-center rounded-lg border border-dashed border-border bg-background text-muted-foreground">
                    <BookOpenText className="size-8" aria-hidden="true" />
                  </div>
                </div>
                <div className="grid gap-2 border-t border-border px-6 py-5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="m-0 text-sm font-semibold">
                      {projectContext?.projectTitle ?? "未命名记忆书"}
                    </p>
                    <Badge variant="secondary">{copy.label}</Badge>
                  </div>
                  <p className="m-0 text-xs leading-5 text-muted-foreground">
                    {copy.body}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Metric label="素材" value="0" />
              <Metric label="页面" value="0" />
              <Metric label="机关" value="3" />
            </div>
          </div>
        </section>
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 rounded-lg border border-border bg-card px-3 py-2">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-lg font-semibold leading-none">{value}</span>
    </div>
  );
}
