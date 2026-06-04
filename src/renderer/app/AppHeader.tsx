import {
  BookOpenText,
  FileText,
  FolderOpen,
  Images,
  Send,
  Settings2,
  Upload,
} from "lucide-react";
import type { Ref } from "react";
import suonianChengceMark from "@/assets/brand/suonian-chengce-mark.png";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export type WorkbenchSurface = "Book" | "Library";

type AppHeaderProps = {
  activeSurface: WorkbenchSurface;
  hasProject: boolean;
  isPublishing: boolean;
  isProjectLoading: boolean;
  isRunning: boolean;
  projectTitle: string | null;
  finishedPreviewButtonRef?: Ref<HTMLButtonElement>;
  onCreateProject: () => void;
  onOpenFinishedPreview: () => void;
  onOpenProject: () => void;
  onPublishProject: () => void;
  onSelectSurface: (surface: WorkbenchSurface) => void;
  onStartCollect: () => void;
};

export function AppHeader({
  activeSurface,
  hasProject,
  isPublishing,
  isProjectLoading,
  isRunning,
  finishedPreviewButtonRef,
  onCreateProject,
  onOpenFinishedPreview,
  onOpenProject,
  onPublishProject,
  onSelectSurface,
  onStartCollect,
  projectTitle,
}: AppHeaderProps) {
  return (
    <header className="grid h-[52px] grid-cols-[minmax(220px,1fr)_auto_minmax(260px,1fr)] items-center gap-4 border-b border-border bg-sidebar px-4">
      <div className="flex min-w-0 items-center gap-3">
        <img
          src={suonianChengceMark}
          className="h-6 w-auto shrink-0"
          alt=""
          aria-hidden="true"
        />
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="m-0 text-lg font-semibold tracking-normal">
            所念成册
          </h1>
          <span className="max-w-48 truncate rounded-md border border-border bg-background px-2 py-0.5 text-xs text-muted-foreground">
            {projectTitle ?? "未选择记忆书"}
          </span>
        </div>
      </div>

      <nav
        aria-label="主页面"
        className="flex items-center rounded-md border border-border bg-background p-0.5 shadow-sm"
      >
        <Button
          aria-current={activeSurface === "Book" ? "page" : undefined}
          aria-pressed={activeSurface === "Book"}
          size="sm"
          type="button"
          variant={activeSurface === "Book" ? "secondary" : "ghost"}
          onClick={() => onSelectSurface("Book")}
        >
          <BookOpenText aria-hidden="true" />
          记忆书
        </Button>
        <Button
          aria-current={activeSurface === "Library" ? "page" : undefined}
          aria-pressed={activeSurface === "Library"}
          size="sm"
          type="button"
          variant={activeSurface === "Library" ? "secondary" : "ghost"}
          onClick={() => onSelectSurface("Library")}
        >
          <Images aria-hidden="true" />
          素材库
        </Button>
      </nav>

      <div className="flex min-w-0 items-center justify-end gap-2">
        <div className="flex items-center rounded-md border border-border bg-background p-0.5 shadow-sm">
          <Button
            ref={finishedPreviewButtonRef}
            variant="ghost"
            size="sm"
            type="button"
            disabled={!hasProject || isProjectLoading}
            onClick={onOpenFinishedPreview}
          >
            <BookOpenText aria-hidden="true" />
            成品预览
          </Button>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            disabled={!hasProject || isProjectLoading || isPublishing}
            onClick={onPublishProject}
          >
            <Upload aria-hidden="true" />
            {isPublishing ? "发布中" : "发布"}
          </Button>
        </div>

        <div className="flex items-center rounded-md border border-border bg-background p-0.5 shadow-sm">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    variant="ghost"
                    size="sm"
                    type="button"
                    disabled
                    aria-label="设置暂未开放"
                  >
                    <Settings2 aria-hidden="true" />
                    设置
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom">设置暂未开放</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        <div className="flex items-center rounded-md border border-border bg-background p-0.5 shadow-sm">
          <Button
            variant="ghost"
            size="sm"
            type="button"
            disabled={isProjectLoading || isRunning}
            onClick={onOpenProject}
          >
            <FolderOpen aria-hidden="true" />
            打开
          </Button>
          <Button
            variant="ghost"
            size="sm"
            type="button"
            disabled={isProjectLoading || isRunning}
            onClick={onCreateProject}
          >
            <FileText aria-hidden="true" />
            新建
          </Button>
        </div>

        {activeSurface === "Book" ? (
          <Button
            size="sm"
            type="button"
            disabled={!hasProject || isProjectLoading || isRunning}
            onClick={onStartCollect}
          >
            <Send aria-hidden="true" />
            收集
          </Button>
        ) : null}
      </div>
    </header>
  );
}
