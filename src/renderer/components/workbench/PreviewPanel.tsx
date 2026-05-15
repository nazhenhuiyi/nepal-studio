import {
  BookOpenText,
  SquareStack,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { workspaceTabMetadata } from "./workspaceTabs";
import type { CurrentProjectContext, WorkspaceTab } from "@shared/types/chat";
import type { NepalProjectDocument } from "@shared/types/project";

type PreviewPanelProps = {
  activeTab: WorkspaceTab;
  projectContext: CurrentProjectContext | null;
  projectDocument: NepalProjectDocument | null;
};

export function PreviewPanel({
  activeTab,
  projectContext,
  projectDocument,
}: PreviewPanelProps) {
  const copy = workspaceTabMetadata[activeTab];
  const assetCount = projectDocument?.assets.length ?? 0;
  const pageCount = projectDocument?.pages.length ?? 0;
  const mechanismCount = new Set(
    projectDocument?.pages.map((page) => page.mechanism.templateId) ?? []
  ).size;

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
              <Metric label="素材" value={assetCount.toString()} />
              <Metric label="页面" value={pageCount.toString()} />
              <Metric label="机关" value={mechanismCount.toString()} />
            </div>

            <PreviewSummary
              activeTab={activeTab}
              projectDocument={projectDocument}
            />
          </div>
        </section>
      </div>
    </section>
  );
}

function PreviewSummary({
  activeTab,
  projectDocument,
}: {
  activeTab: WorkspaceTab;
  projectDocument: NepalProjectDocument | null;
}) {
  if (!projectDocument) {
    return null;
  }

  if (activeTab === "Assets") {
    return (
      <div className="grid gap-2 rounded-lg border border-border bg-card p-3">
        {projectDocument.assets.slice(0, 5).map((asset) => (
          <SummaryRow
            key={asset.id}
            label={asset.title.value}
            value={asset.tags.value.slice(0, 2).join(" / ") || asset.type}
          />
        ))}
      </div>
    );
  }

  if (activeTab === "Arrangement") {
    return (
      <div className="grid gap-2 rounded-lg border border-border bg-card p-3">
        {projectDocument.pages.slice(0, 5).map((page) => (
          <SummaryRow
            key={page.id}
            label={`${page.order + 1}. ${page.title.value}`}
            value={`${page.mechanism.templateId} · ${page.status}`}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-2 rounded-lg border border-border bg-card p-3">
      <SummaryRow
        label="收礼人"
        value={projectDocument.project?.recipient.value || "待确认"}
      />
      <SummaryRow
        label="关系"
        value={projectDocument.project?.relationship.value || "待确认"}
      />
      <SummaryRow
        label="语气"
        value={projectDocument.project?.tone.value || "warm"}
      />
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 text-xs">
      <span className="min-w-0 truncate font-medium text-foreground">
        {label}
      </span>
      <span className="max-w-[55%] truncate text-right text-muted-foreground">
        {value}
      </span>
    </div>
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
