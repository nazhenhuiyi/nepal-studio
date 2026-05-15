import {
  BookOpenText,
  CheckCircle2,
  ImagePlus,
  Layers3,
  MousePointerClick,
  Sparkles,
  SquareStack,
} from "lucide-react";
import type { ReactElement } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CurrentProjectContext, WorkspaceTab } from "@shared/types/chat";

type PreviewPanelProps = {
  activeTab: WorkspaceTab;
  projectContext: CurrentProjectContext | null;
};

const tabPreviewCopy = {
  Brief: {
    eyebrow: "Brief",
    title: "创作简报",
    body: "记录对象、关系、制作动机、语气边界和必须避开的事实风险。",
    file: "notes/brief.md",
  },
  Memories: {
    eyebrow: "Memories",
    title: "记忆素材",
    body: "沉淀用户确认过的真实记忆、时间线、人物关系和可引用原话。",
    file: "notes/memories.md",
  },
  Assets: {
    eyebrow: "Assets",
    title: "素材索引",
    body: "把照片、聊天记录、票据、地点和待追问线索整理成可追溯清单。",
    file: "notes/asset-index.md",
  },
  Arrangement: {
    eyebrow: "Arrangement",
    title: "页面编排",
    body: "规划页序、机关、节奏和结构化 project.json 的后续写入方向。",
    file: "notes/arrangement.md",
  },
} satisfies Record<
  WorkspaceTab,
  {
    eyebrow: string;
    title: string;
    body: string;
    file: string;
  }
>;

export function PreviewPanel({ activeTab, projectContext }: PreviewPanelProps) {
  const copy = tabPreviewCopy[activeTab];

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
          <div className="flex items-center gap-2">
            <Badge variant="outline">空草稿</Badge>
            <Button variant="outline" size="sm">
              <ImagePlus aria-hidden="true" />
              导入素材
            </Button>
            <Button size="sm">
              <Sparkles aria-hidden="true" />
              生成编排
            </Button>
          </div>
        </header>

        <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_260px] gap-5">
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
                      <Badge variant="secondary">{activeTab}</Badge>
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

          <aside className="grid content-start gap-4">
            <section className="grid gap-2">
              <h3 className="m-0 text-xs font-semibold text-foreground">
                当前页面
              </h3>
              <div className="grid gap-2 rounded-lg border border-border bg-card p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{copy.file}</span>
                  <Badge variant="secondary">待接入</Badge>
                </div>
                <p className="m-0 text-xs leading-5 text-muted-foreground">
                  中央区域先保留初始化应用的工作台容器；右侧 Codex 会基于当前 tab 写入或建议修改。
                </p>
              </div>
            </section>

            <section className="grid gap-2">
              <h3 className="m-0 text-xs font-semibold text-foreground">
                P0 机关
              </h3>
              <MechanismRow icon={<BookOpenText />} label="封面页" />
              <MechanismRow icon={<Layers3 />} label="翻翻页" />
              <MechanismRow icon={<MousePointerClick />} label="信封页" />
            </section>
          </aside>
        </div>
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

function MechanismRow({
  icon,
  label,
}: {
  icon: ReactElement;
  label: string;
}) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-xs">
      <span className="grid size-6 place-items-center rounded-sm bg-muted text-muted-foreground [&_svg]:size-3.5">
        {icon}
      </span>
      <span className="font-medium">{label}</span>
      <CheckCircle2 className="size-3.5 text-primary" aria-hidden="true" />
    </div>
  );
}
