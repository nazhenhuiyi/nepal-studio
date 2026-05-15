import {
  Circle,
  FileText,
  Folder,
  Images,
  LayoutList,
  MessageSquareQuote,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { workspaceTabMetadata, workspaceTabs } from "./workspaceTabs";
import type { WorkspaceTab } from "@shared/types/chat";

type LeftSidebarProps = {
  activeTab: WorkspaceTab;
  isRunning: boolean;
  onSelectTab: (tab: WorkspaceTab) => void;
  onStartDraft: () => void;
};

export function LeftSidebar({
  activeTab,
  isRunning,
  onSelectTab,
  onStartDraft,
}: LeftSidebarProps) {
  const activeTabMeta = workspaceTabMetadata[activeTab];
  const isActionPending =
    activeTabMeta.value === "Assets" || activeTabMeta.value === "Arrangement";

  return (
    <aside className="grid min-h-0 border-r border-border bg-sidebar">
      <div className="grid min-h-0 content-start gap-3 p-4">
        <Tabs
          className="grid gap-2"
          value={activeTab}
          onValueChange={(value) => onSelectTab(value as WorkspaceTab)}
        >
          <TabsList className="grid h-9 w-full grid-cols-3 rounded-md border border-border bg-muted/70 p-0.5">
            {workspaceTabs.map((tab) => (
              <TabsTrigger
                key={tab.value}
                value={tab.value}
                className="h-8 rounded-sm border border-transparent px-0 text-[0.7rem] font-medium text-muted-foreground shadow-none hover:text-foreground data-active:border-border data-active:bg-background data-active:text-foreground data-active:shadow-sm data-[state=active]:border-border data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                {tabTriggerIcon(tab.value)}
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {workspaceTabs.map((tab) => (
            <TabsContent
              key={tab.value}
              value={tab.value}
              className="mt-2 rounded-md border border-border bg-background p-3"
            >
              <div className="grid gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="grid min-w-0 gap-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                      <Sparkles
                        className="size-3.5 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span>{tab.title}</span>
                    </div>
                    <p className="m-0 text-xs leading-5 text-muted-foreground">
                      {tab.body}
                    </p>
                  </div>
                  <Badge variant="outline">{tab.status}</Badge>
                </div>

                <div className="grid gap-1.5 border-t border-border pt-3">
                  <ResourceRow icon="file" label={tab.file} />
                  {tab.secondaryFile ? (
                    <ResourceRow icon="folder" label={tab.secondaryFile} />
                  ) : null}
                </div>

                <div className="grid gap-1.5 border-t border-border pt-3">
                  {tab.focusItems.map((item) => (
                    <FocusRow key={item} label={item} />
                  ))}
                </div>

                {tab.value === "Arrangement" ? <MechanismStatus /> : null}

                <Button
                  className="w-full justify-start"
                  variant={isActionPending ? "outline" : "secondary"}
                  disabled={isRunning || isActionPending}
                  onClick={onStartDraft}
                >
                  {tabActionIcon(tab.value)}
                  {tab.actionLabel}
                </Button>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </aside>
  );
}

function ResourceRow({
  icon,
  label,
}: {
  icon: "file" | "folder";
  label: string;
}) {
  const Icon = icon === "file" ? FileText : Folder;

  return (
    <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate font-mono text-[0.7rem]">{label}</span>
    </div>
  );
}

function FocusRow({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-foreground">
      <Circle className="size-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </div>
  );
}

function MechanismStatus() {
  return (
    <div className="grid gap-1.5 border-t border-border pt-3">
      <FocusRow label="封面页" />
      <FocusRow label="翻翻页" />
      <FocusRow label="信封页" />
    </div>
  );
}

function tabActionIcon(tab: WorkspaceTab) {
  switch (tab) {
    case "Memory":
      return <MessageSquareQuote aria-hidden="true" />;
    case "Assets":
      return <Images aria-hidden="true" />;
    case "Arrangement":
      return <LayoutList aria-hidden="true" />;
  }
}

function tabTriggerIcon(tab: WorkspaceTab) {
  switch (tab) {
    case "Memory":
      return <MessageSquareQuote className="size-3.5" aria-hidden="true" />;
    case "Assets":
      return <Images className="size-3.5" aria-hidden="true" />;
    case "Arrangement":
      return <LayoutList className="size-3.5" aria-hidden="true" />;
  }
}
