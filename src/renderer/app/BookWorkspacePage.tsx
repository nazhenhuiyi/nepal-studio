import {
  BookOpenText,
  FileText,
  FolderOpen,
  PanelRightOpen,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { CodexChatPanel } from "@/components/chat/CodexChatPanel";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { LeftSidebar } from "@/components/workbench/LeftSidebar";
import { PreviewPanel } from "@/components/workbench/PreviewPanel";
import {
  useWorkbenchChat,
  useWorkbenchProjectSelection,
} from "./WorkbenchContext";
import {
  DEFAULT_WORKSPACE_TAB,
  type WorkspaceTab,
} from "@shared/types/chat";

const leftSidebarWidth = 300;
const resizeHandleWidth = 8;
const collapsedChatRailWidth = 48;
const previewMinimumWidth = 480;
const defaultChatPanelWidth = 400;
const minimumChatPanelWidth = 320;
const legacyChatPanelStorageKey = "nepal-studio:book-workspace-chat-width";
const legacyChatPanelCollapsedStorageKey =
  "nepal-studio:book-workspace-chat-collapsed";

export function BookWorkspacePage() {
  const {
    chatPanelState,
    onChatPanelStateChange,
    ...chatProps
  } = useWorkbenchChat();
  const {
    isProjectLoading,
    onCreateProject,
    onOpenProject,
    projectContext,
    workspaceError,
  } = useWorkbenchProjectSelection();
  const [chatPanelWidth, setChatPanelWidth] = useState(() =>
    initialChatPanelWidth(chatPanelState.width)
  );
  const [isChatPanelCollapsed, setIsChatPanelCollapsed] = useState(
    initialChatPanelCollapsed(chatPanelState.collapsed)
  );
  const [isResizeActive, setIsResizeActive] = useState(false);
  const workspaceGridRef = useRef<HTMLElement | null>(null);
  const dragStateRef = useRef<{
    currentWidth: number;
    startX: number;
    startWidth: number;
  } | null>(null);

  const commitChatPanelState = useCallback(
    (nextWidth: number, nextCollapsed: boolean) => {
      onChatPanelStateChange({
        width: clampChatPanelWidth(nextWidth),
        collapsed: nextCollapsed,
      });
    },
    [onChatPanelStateChange]
  );

  useEffect(() => {
    if (isResizeActive) {
      return;
    }

    setChatPanelWidth(initialChatPanelWidth(chatPanelState.width));
  }, [chatPanelState.width, isResizeActive]);

  useEffect(() => {
    setIsChatPanelCollapsed(initialChatPanelCollapsed(chatPanelState.collapsed));
  }, [chatPanelState.collapsed]);

  useEffect(() => {
    function handleResize() {
      setChatPanelWidth((currentWidth) => clampChatPanelWidth(currentWidth));
    }

    window.addEventListener("resize", handleResize);
    handleResize();

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => () => restoreDragBodyStyle(), []);

  const handleResizePointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      event.preventDefault();
      dragStateRef.current = {
        currentWidth: chatPanelWidth,
        startX: event.clientX,
        startWidth: chatPanelWidth,
      };

      setIsResizeActive(true);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";

      function handlePointerMove(pointerEvent: globalThis.PointerEvent) {
        const dragState = dragStateRef.current;

        if (!dragState) {
          return;
        }

        const nextWidth = clampChatPanelWidth(
          dragState.startWidth + dragState.startX - pointerEvent.clientX
        );

        dragState.currentWidth = nextWidth;
        workspaceGridRef.current?.style.setProperty(
          "grid-template-columns",
          gridTemplateColumnsFor(nextWidth, false)
        );
      }

      function handlePointerUp() {
        const finalWidth = dragStateRef.current?.currentWidth ?? chatPanelWidth;

        dragStateRef.current = null;
        setIsResizeActive(false);
        setChatPanelWidth(finalWidth);
        commitChatPanelState(finalWidth, isChatPanelCollapsed);
        restoreDragBodyStyle();
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
      }

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
    },
    [chatPanelWidth, commitChatPanelState, isChatPanelCollapsed]
  );

  function handleResizeKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }

    event.preventDefault();
    const nextWidth = clampChatPanelWidth(
      chatPanelWidth + (event.key === "ArrowLeft" ? 24 : -24)
    );

    setChatPanelWidth(nextWidth);
    commitChatPanelState(nextWidth, isChatPanelCollapsed);
  }

  function handleChatPanelCollapsedChange(nextCollapsed: boolean) {
    setIsChatPanelCollapsed(nextCollapsed);
    commitChatPanelState(chatPanelWidth, nextCollapsed);
  }

  const composerCopy = composerCopyForTab(
    chatProps.projectContext?.currentTab ?? DEFAULT_WORKSPACE_TAB
  );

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
    <section
      ref={workspaceGridRef}
      className="grid min-h-0 overflow-hidden"
      style={{
        gridTemplateColumns: gridTemplateColumnsFor(
          chatPanelWidth,
          isChatPanelCollapsed
        ),
      }}
    >
      <LeftSidebar />
      <PreviewPanel />
      {isChatPanelCollapsed ? (
        <CollapsedChatRail
          onExpand={() => handleChatPanelCollapsedChange(false)}
        />
      ) : (
        <>
          <div
            aria-label="调整 Codex 对话宽度"
            aria-orientation="vertical"
            aria-valuemax={maximumChatPanelWidth()}
            aria-valuemin={minimumChatPanelWidth}
            aria-valuenow={chatPanelWidth}
            className="group relative z-10 cursor-col-resize bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
            role="separator"
            tabIndex={0}
            onKeyDown={handleResizeKeyDown}
            onPointerDown={handleResizePointerDown}
          >
            <div
              className={cn(
                "absolute inset-y-0 left-1/2 w-px -translate-x-1/2 rounded-full bg-border transition-[background-color,width] duration-150 group-hover:w-1 group-hover:bg-primary/55 group-focus-visible:w-1 group-focus-visible:bg-primary",
                isResizeActive && "w-1 bg-primary/70"
              )}
            />
          </div>
          <CodexChatPanel
            {...chatProps}
            composerFooterHint={composerCopy.footerHint}
            composerPlaceholder={composerCopy.placeholder}
            showLeftBorder={false}
            onCollapse={() => handleChatPanelCollapsedChange(true)}
          />
        </>
      )}
    </section>
  );
}

function clampChatPanelWidth(width: number) {
  return Math.round(
    Math.min(
      Math.max(width, minimumChatPanelWidth),
      maximumChatPanelWidth()
    )
  );
}

function gridTemplateColumnsFor(width: number, isCollapsed: boolean) {
  return isCollapsed
    ? `${leftSidebarWidth}px minmax(0,1fr) ${collapsedChatRailWidth}px`
    : `${leftSidebarWidth}px minmax(0,1fr) ${resizeHandleWidth}px ${width}px`;
}

function initialChatPanelWidth(storedWidth: number | undefined) {
  return clampChatPanelWidth(
    storedWidth ?? readLegacyStoredChatPanelWidth() ?? defaultChatPanelWidth
  );
}

function initialChatPanelCollapsed(storedCollapsed: boolean | undefined) {
  return storedCollapsed ?? readLegacyStoredChatPanelCollapsed() ?? false;
}

function composerCopyForTab(tab: WorkspaceTab) {
  switch (tab) {
    case "Assets":
      return {
        placeholder: "先给几张照片、聊天截图、票据或地点线索...",
        footerHint: "粘贴或添加图片后选择用途：仅作参考，或加入素材。",
      };
    case "Memory":
      return {
        placeholder: "补充对象、关系、做这本书的原因，或讲一段真实记忆...",
        footerHint: "粘贴或添加图片后选择用途：仅作参考，或加入素材。",
      };
    case "Arrangement":
      return {
        placeholder: "素材够用后，可以说：生成一版页面草稿。",
        footerHint: "当前对话会带上编排上下文和选中的页面。",
      };
  }
}

function readLegacyStoredChatPanelWidth() {
  const storedWidth = Number(localStorage.getItem(legacyChatPanelStorageKey));

  return Number.isFinite(storedWidth) && storedWidth > 0
    ? storedWidth
    : undefined;
}

function readLegacyStoredChatPanelCollapsed() {
  const storedCollapsed = localStorage.getItem(legacyChatPanelCollapsedStorageKey);

  if (storedCollapsed === "true") {
    return true;
  }

  if (storedCollapsed === "false") {
    return false;
  }

  return undefined;
}

function maximumChatPanelWidth() {
  return Math.max(
    minimumChatPanelWidth,
    window.innerWidth - leftSidebarWidth - resizeHandleWidth - previewMinimumWidth
  );
}

function restoreDragBodyStyle() {
  document.body.style.cursor = "";
  document.body.style.userSelect = "";
}

function CollapsedChatRail({ onExpand }: { onExpand: () => void }) {
  return (
    <TooltipProvider>
      <aside className="flex h-full min-h-0 items-start justify-center border-l border-border bg-sidebar px-1 py-3">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="展开 Codex 对话"
              onClick={onExpand}
            >
              <PanelRightOpen aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">展开 Codex 对话</TooltipContent>
        </Tooltip>
      </aside>
    </TooltipProvider>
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
            先打开一本记忆书
          </h2>
          <p className="m-0 text-sm leading-6 text-muted-foreground">
            新建一本送人的记忆书，或继续编辑已经保存的那一本。
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button disabled={isLoading} onClick={onCreate}>
            <FileText aria-hidden="true" />
            新建记忆书
          </Button>
          <Button variant="outline" disabled={isLoading} onClick={onOpen}>
            <FolderOpen aria-hidden="true" />
            打开已有
          </Button>
        </div>

        <p className="m-0 text-xs leading-5 text-muted-foreground">
          内容保存在本机：~/.nepal-studio
        </p>

        {error ? (
          <p className="m-0 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
