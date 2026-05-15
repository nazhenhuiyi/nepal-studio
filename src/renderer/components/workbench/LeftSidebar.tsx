import {
  ClipboardList,
  FileText,
  Images,
  LayoutList,
  MessageSquareQuote,
  Sparkles,
} from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CurrentProjectContext, WorkspaceTab } from "@shared/types/chat";

const workspaceTabs = [
  {
    value: "Brief",
    label: "简报",
    title: "创作简报",
    file: "notes/brief.md",
    detail: "对象、关系、动机、语气和禁区。",
  },
  {
    value: "Memories",
    label: "记忆",
    title: "记忆片段",
    file: "notes/memories.md",
    detail: "只记录用户提供或确认过的真实材料。",
  },
  {
    value: "Assets",
    label: "素材",
    title: "素材盘点",
    file: "notes/asset-index.md",
    detail: "照片、聊天记录、票据和可追溯线索。",
  },
  {
    value: "Arrangement",
    label: "编排",
    title: "页面编排",
    file: "notes/arrangement.md",
    detail: "页序、机关、节奏和待检查项。",
  },
] satisfies Array<{
  value: WorkspaceTab;
  label: string;
  title: string;
  file: string;
  detail: string;
}>;

type LeftSidebarProps = {
  activeTab: WorkspaceTab;
  isRunning: boolean;
  projectContext: CurrentProjectContext | null;
  onSelectTab: (tab: WorkspaceTab) => void;
  onStartDraft: () => void;
};

export function LeftSidebar({
  activeTab,
  isRunning,
  projectContext,
  onSelectTab,
  onStartDraft,
}: LeftSidebarProps) {
  const activeTabMeta =
    workspaceTabs.find((tab) => tab.value === activeTab) ?? workspaceTabs[0];

  return (
    <aside className="grid min-h-0 border-r border-border bg-sidebar">
      <div className="grid min-h-0 content-start gap-4 p-4">
        <section className="grid gap-1.5">
          <p className="m-0 text-xs font-medium text-muted-foreground">
            Workspace
          </p>
          <div className="flex items-start justify-between gap-2">
            <h2 className="m-0 text-sm font-semibold leading-5 tracking-normal">
              记忆书创作空间
            </h2>
            <Badge variant="secondary">本地</Badge>
          </div>
          <p className="m-0 truncate text-xs leading-5 text-muted-foreground">
            {projectContext?.projectPath ?? "正在准备本地工作区"}
          </p>
        </section>

        <Tabs
          value={activeTab}
          onValueChange={(value) => onSelectTab(value as WorkspaceTab)}
        >
          <TabsList className="grid w-full grid-cols-4">
            {workspaceTabs.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value}>
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          {workspaceTabs.map((tab) => (
            <TabsContent
              key={tab.value}
              value={tab.value}
              className="mt-2 grid gap-2 rounded-md border border-border bg-background px-3 py-2.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
                <span>{tab.title}</span>
              </div>
              <p className="m-0 text-sm font-semibold leading-5">{tab.file}</p>
              <p className="m-0 text-xs leading-5 text-muted-foreground">
                {tab.detail}
              </p>
            </TabsContent>
          ))}
        </Tabs>

        <section className="grid gap-2">
          <h3 className="m-0 text-xs font-semibold text-foreground">
            当前上下文
          </h3>
          <OutlineItem
            icon={<FileText aria-hidden="true" />}
            label={activeTabMeta.title}
            value={activeTabMeta.file}
          />
          <OutlineItem
            icon={<Images aria-hidden="true" />}
            label="素材入口"
            value="assets/original"
          />
          <OutlineItem
            icon={<LayoutList aria-hidden="true" />}
            label="页面配方"
            value="project.json + pages"
          />
        </section>

        <Separator />

        <section className="grid gap-2">
          <h3 className="m-0 text-xs font-semibold text-foreground">
            初始化骨架
          </h3>
          <OutlineItem
            icon={<ClipboardList aria-hidden="true" />}
            label="Codex 笔记"
            value="brief / memories / arrangement"
          />
          <OutlineItem
            icon={<MessageSquareQuote aria-hidden="true" />}
            label="右侧对话"
            value="history + image context"
          />
        </section>

        <Button
          className="w-full justify-start"
          variant="secondary"
          disabled={isRunning}
          onClick={onStartDraft}
        >
          <MessageSquareQuote aria-hidden="true" />
          询问当前 tab
        </Button>
      </div>
    </aside>
  );
}

function OutlineItem({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs">
      <span className="grid size-6 place-items-center rounded-sm bg-muted text-muted-foreground [&_svg]:size-3.5">
        {icon}
      </span>
      <span className="grid min-w-0 gap-0.5">
        <span className="font-medium text-foreground">{label}</span>
        <span className="truncate text-muted-foreground">{value}</span>
      </span>
    </div>
  );
}
