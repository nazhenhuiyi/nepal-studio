import { BookOpenText, FileText, FolderOpen } from "lucide-react";
import { CodexChatPanel } from "@/components/chat/CodexChatPanel";
import { Button } from "@/components/ui/button";
import { LeftSidebar } from "@/components/workbench/LeftSidebar";
import { PreviewPanel } from "@/components/workbench/PreviewPanel";
import {
  useWorkbenchChat,
  useWorkbenchProjectSelection,
} from "./WorkbenchContext";

export function BookWorkspacePage() {
  const chatProps = useWorkbenchChat();
  const {
    isProjectLoading,
    onCreateProject,
    onOpenProject,
    projectContext,
    workspaceError,
  } = useWorkbenchProjectSelection();

  if (!projectContext) {
    return (
      <ProjectSelectionEmptyState
        error={workspaceError}
        isLoading={isProjectLoading}
        onCreate={onCreateProject}
        onOpen={onOpenProject}
      />
    );
  }

  return (
    <section className="grid min-h-0 grid-cols-[300px_minmax(0,1fr)_400px] overflow-hidden">
      <LeftSidebar />
      <PreviewPanel />
      <CodexChatPanel {...chatProps} />
    </section>
  );
}

function ProjectSelectionEmptyState({
  error,
  isLoading,
  onCreate,
  onOpen,
}: {
  error: string | null;
  isLoading: boolean;
  onCreate: () => void;
  onOpen: () => void;
}) {
  return (
    <section className="grid min-h-0 place-items-center overflow-hidden bg-background p-6">
      <div className="grid w-full max-w-[520px] gap-5 rounded-lg border border-border bg-card p-6 shadow-sm">
        <div className="grid gap-2">
          <BookOpenText className="size-6 text-primary" aria-hidden="true" />
          <h2 className="m-0 text-lg font-semibold tracking-normal">
            选择一个记忆书项目
          </h2>
          <p className="m-0 text-sm leading-6 text-muted-foreground">
            数据目录：~/.nepal-studio
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button disabled={isLoading} onClick={onCreate}>
            <FileText aria-hidden="true" />
            新建项目
          </Button>
          <Button variant="outline" disabled={isLoading} onClick={onOpen}>
            <FolderOpen aria-hidden="true" />
            打开项目
          </Button>
        </div>

        {error ? (
          <p className="m-0 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
