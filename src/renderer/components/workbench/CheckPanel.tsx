import {
  AlertCircle,
  CheckCircle2,
  CircleDashed,
  ShieldCheck,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const checks = [
  {
    label: "project.json",
    detail: "schemaVersion、assets、pages",
    state: "待接入",
  },
  {
    label: "素材来源",
    detail: "用户素材优先，AI 装饰单独标记",
    state: "待接入",
  },
  {
    label: "AI 确认",
    detail: "私人表达进入预览前必须确认",
    state: "待接入",
  },
  {
    label: "机关槽位",
    detail: "封面、翻翻页、信封页必填项",
    state: "待接入",
  },
];

export function CheckPanel() {
  return (
    <aside className="grid min-h-0 border-l border-border bg-sidebar">
      <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-4 p-4">
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            <h2 className="m-0 truncate text-base font-semibold tracking-normal">
              检查面板
            </h2>
          </div>
          <Badge variant="outline">0 issues</Badge>
        </header>

        <div className="grid content-start gap-3 overflow-hidden">
          <section className="grid gap-2 rounded-md border border-border bg-background px-3 py-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <AlertCircle className="size-3.5 text-primary" aria-hidden="true" />
              <span>预览状态</span>
            </div>
            <p className="m-0 text-sm font-semibold leading-5">等待项目数据</p>
            <p className="m-0 text-xs leading-5 text-muted-foreground">
              初始化阶段只保留检查入口，不渲染完成态。
            </p>
          </section>

          <section className="grid gap-2">
            <h3 className="m-0 text-xs font-semibold text-foreground">
              验收项
            </h3>
            <div className="grid gap-1.5">
              {checks.map((check) => (
                <div
                  key={check.label}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs"
                >
                  <CircleDashed
                    className="size-3.5 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="grid min-w-0 gap-0.5">
                    <span className="font-medium text-foreground">
                      {check.label}
                    </span>
                    <span className="truncate text-muted-foreground">
                      {check.detail}
                    </span>
                  </span>
                  <Badge variant="secondary">{check.state}</Badge>
                </div>
              ))}
            </div>
          </section>
        </div>

        <footer className="grid gap-2 border-t border-border pt-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CheckCircle2 className="size-3.5 text-primary" aria-hidden="true" />
            类型、schema 和 IPC 边界已建立
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CircleDashed className="size-3.5" aria-hidden="true" />
            下一步接入项目读写服务
          </div>
        </footer>
      </div>
    </aside>
  );
}
