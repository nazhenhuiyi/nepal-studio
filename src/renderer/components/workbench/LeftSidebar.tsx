import {
  Circle,
  FileText,
  Folder,
  FolderPlus,
  Images,
  LayoutList,
  MessageSquareQuote,
  Sparkles,
} from "lucide-react";
import { useRef, type RefObject } from "react";
import {
  useWorkbenchNavigation,
  type RequestProjectAssetGenerationInput,
} from "@/app/WorkbenchContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProjectAssetGenerationPanel } from "@/components/workbench/PreviewPanel";
import { collectPageAssetRefs } from "@shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import {
  projectValidationByPageId,
  validateProjectDocument,
} from "@shared/validation/project-document";
import {
  getGeneratedVisualAssets,
  getMemoryEvidenceAssets,
} from "./workbench-metrics";
import {
  assetWorkspaceAnchorItems,
  assetWorkspaceAnchors,
} from "./workspaceAnchors";
import { workspaceTabs } from "./workspaceTabs";
import type {
  Page,
  PageStatus,
  CurrentProjectContext,
  NepalProjectDocument,
  WorkspaceTab,
} from "@shared/types";
import { CHAT_IMAGE_ATTACHMENT_MIME_TYPES } from "@shared/types/chat";
import type { PageValidation } from "@shared/types";

export function LeftSidebar() {
  const {
    activeTab,
    isRunning,
    isSavingAttachments,
    onAddProjectAssetAttachments,
    onDismissProjectAssetGenerationWarning,
    onSelectPage,
    onSelectTab,
    onStartDraft,
    projectAssetGenerationWarning,
    projectContext,
    projectDocument,
    recentGeneratedAssetId,
    requestProjectAssetGeneration,
    selectedPageId,
  } = useWorkbenchNavigation();
  const assetInputRef = useRef<HTMLInputElement | null>(null);
  const arrangementPages = [...(projectDocument?.pages ?? [])].sort(
    (a, b) => a.order - b.order
  );
  const validation = projectDocument
    ? validateProjectDocument("local", projectDocument)
    : null;
  const validationByPageId = validation
    ? projectValidationByPageId(validation)
    : new Map<string, PageValidation>();
  const activeArrangementPageId =
    selectedPageId ||
    arrangementPages.find(
      (page) =>
        validationByPageId.get(page.id)?.computedStatus !== "preview-ready"
    )?.id ||
    arrangementPages[0]?.id;

  return (
    <aside className="grid min-h-0 border-r border-border bg-sidebar">
      <input
        ref={assetInputRef}
        type="file"
        className="hidden"
        accept={CHAT_IMAGE_ATTACHMENT_MIME_TYPES.join(",")}
        multiple
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);

          if (files.length > 0) {
            onAddProjectAssetAttachments(files);
          }

          event.currentTarget.value = "";
        }}
      />
      <div className="grid min-h-0 p-4">
        <Tabs
          className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-2"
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
          {workspaceTabs.map((tab) => {
            const status = tabStatus(tab.value, tab.status, arrangementPages);
            const isActionPending = tab.value === "Arrangement";

            return (
              <TabsContent
                key={tab.value}
                value={tab.value}
                className={`mt-2 min-h-0 rounded-md border border-border bg-background p-3 ${
                  tab.value === "Assets" ? "overflow-y-auto" : "overflow-hidden"
                }`}
              >
                <div
                  className={
                    tab.value === "Arrangement"
                      ? "grid h-full min-h-0 grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-3"
                      : "grid content-start gap-3"
                  }
                >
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
                    <Badge variant="outline">{status}</Badge>
                  </div>

                  <div className="grid gap-1.5 border-t border-border pt-3">
                    <ResourceRow icon="file" label={tab.file} />
                    {tab.secondaryFile ? (
                      <ResourceRow icon="folder" label={tab.secondaryFile} />
                    ) : null}
                  </div>

                  {tab.value === "Arrangement" ? (
                    <ArrangementPageSelector
                      pages={arrangementPages}
                      validationByPageId={validationByPageId}
                      selectedPageId={activeArrangementPageId}
                      onSelectPage={onSelectPage}
                    />
                  ) : tab.value === "Assets" ? (
                    <AssetSidebarWorkspace
                      assetInputRef={assetInputRef}
                      isRunning={isRunning}
                      isSavingAttachments={isSavingAttachments}
                      onDismissProjectAssetGenerationWarning={
                        onDismissProjectAssetGenerationWarning
                      }
                      onSelectTab={onSelectTab}
                      projectAssetGenerationWarning={
                        projectAssetGenerationWarning
                      }
                      projectContext={projectContext}
                      projectDocument={projectDocument}
                      recentGeneratedAssetId={recentGeneratedAssetId}
                      requestProjectAssetGeneration={
                        requestProjectAssetGeneration
                      }
                    />
                  ) : (
                    <div className="grid content-start gap-1.5 border-t border-border pt-3">
                      {tab.focusItems.map((item) => (
                        <FocusRow key={item} label={item} />
                      ))}
                    </div>
                  )}

                  {tab.value !== "Assets" ? (
                    <Button
                      className="w-full justify-start"
                      variant={isActionPending ? "outline" : "secondary"}
                      disabled={isRunning || isActionPending}
                      onClick={() => {
                        onStartDraft();
                      }}
                    >
                      {tabActionIcon(tab.value)}
                      {tab.actionLabel}
                    </Button>
                  ) : null}
                </div>
              </TabsContent>
            );
          })}
        </Tabs>
      </div>
    </aside>
  );
}

function tabStatus(
  tab: WorkspaceTab,
  fallbackStatus: string,
  arrangementPages: Page[]
) {
  if (tab !== "Arrangement") {
    return fallbackStatus;
  }

  return arrangementPages.length > 0 ? "已生成" : fallbackStatus;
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

function AssetSidebarWorkspace({
  assetInputRef,
  isRunning,
  isSavingAttachments,
  onDismissProjectAssetGenerationWarning,
  onSelectTab,
  projectAssetGenerationWarning,
  projectContext,
  projectDocument,
  recentGeneratedAssetId,
  requestProjectAssetGeneration,
}: {
  assetInputRef: RefObject<HTMLInputElement | null>;
  isRunning: boolean;
  isSavingAttachments: boolean;
  onDismissProjectAssetGenerationWarning: () => void;
  onSelectTab: (tab: WorkspaceTab) => void;
  projectAssetGenerationWarning: string | null;
  projectContext: CurrentProjectContext | null;
  projectDocument: NepalProjectDocument | null;
  recentGeneratedAssetId: string | null;
  requestProjectAssetGeneration: (
    input: RequestProjectAssetGenerationInput
  ) => Promise<void>;
}) {
  const assets = projectDocument?.assets ?? [];
  const realAssetCount = getMemoryEvidenceAssets(assets).length;
  const generatedAssetCount = getGeneratedVisualAssets(assets).length;

  return (
    <div className="grid content-start gap-3 border-t border-border pt-3">
      <div className="grid gap-2 rounded-md border border-border bg-muted/30 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-foreground">
            素材操作
          </span>
          <span className="text-[0.68rem] text-muted-foreground">入口</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            className="justify-start"
            disabled={isRunning}
            size="sm"
            type="button"
            variant="secondary"
            onClick={() => assetInputRef.current?.click()}
          >
            <FolderPlus aria-hidden="true" />
            导入真实素材
          </Button>
          <Button
            className="justify-start"
            size="sm"
            type="button"
            variant="outline"
            onClick={() => {
              onSelectTab("Assets");
              scrollToWorkspaceAnchor(assetWorkspaceAnchors.library);
            }}
          >
            <Images aria-hidden="true" />
            查看素材库
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[0.68rem] text-muted-foreground">
          <span>真实 {realAssetCount}</span>
          <span>AI {generatedAssetCount}</span>
        </div>
      </div>

      <ProjectAssetGenerationPanel
        assets={assets}
        generationWarning={projectAssetGenerationWarning}
        isRunning={isRunning}
        isSavingAttachments={isSavingAttachments}
        layout="sidebar"
        projectRootPath={projectContext?.projectPath}
        recentGeneratedAssetId={recentGeneratedAssetId}
        onDismissGenerationWarning={onDismissProjectAssetGenerationWarning}
        onGenerateAsset={requestProjectAssetGeneration}
      />

      <div className="grid content-start gap-1.5">
        <div className="flex items-center justify-between gap-2 px-1 text-[0.68rem] font-medium text-muted-foreground">
          <span>页面导航</span>
          <span>点击跳转</span>
        </div>
        {assetWorkspaceAnchorItems.map((item, index) => (
          <AnchorFocusRow
            key={item.id}
            index={index + 1}
            label={item.label}
            onClick={() => {
              onSelectTab("Assets");
              scrollToWorkspaceAnchor(item.id);
            }}
          />
        ))}
      </div>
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

function AnchorFocusRow({
  index,
  label,
  onClick,
}: {
  index: number;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 rounded-md px-1.5 py-1.5 text-left text-xs text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
      type="button"
      onClick={onClick}
    >
      <span
        className="grid size-5 place-items-center rounded border border-border bg-background text-[0.65rem] font-semibold text-muted-foreground"
        aria-hidden="true"
      >
        {index}
      </span>
      <span className="truncate">{label}</span>
    </button>
  );
}

function scrollToWorkspaceAnchor(anchorId: string) {
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      document
        .getElementById(anchorId)
        ?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  });
}

function ArrangementPageSelector({
  onSelectPage,
  pages,
  selectedPageId,
  validationByPageId,
}: {
  onSelectPage: (pageId: string | undefined) => void;
  pages: Page[];
  selectedPageId?: string;
  validationByPageId: Map<string, PageValidation>;
}) {
  return (
    <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-2 border-t border-border pt-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-foreground">页面</span>
        <span className="text-muted-foreground">{pages.length} 页</span>
      </div>
      {pages.length > 0 ? (
        <div className="grid min-h-0 content-start gap-1 overflow-y-auto pr-1">
          {pages.map((page) => (
            <ArrangementPageButton
              key={page.id}
              isSelected={page.id === selectedPageId}
              page={page}
              pageValidation={validationByPageId.get(page.id)}
              onSelectPage={onSelectPage}
            />
          ))}
        </div>
      ) : (
        <p className="m-0 rounded-md border border-dashed border-border px-3 py-2 text-xs leading-5 text-muted-foreground">
          生成页面草稿后，每一页会出现在这里。
        </p>
      )}
    </div>
  );
}

const pageStatusLabels: Record<PageStatus, string> = {
  draft: "草稿",
  "missing-assets": "缺素材",
  "needs-confirmation": "待确认",
  "preview-ready": "可预览",
};

function ArrangementPageButton({
  isSelected,
  onSelectPage,
  page,
  pageValidation,
}: {
  isSelected: boolean;
  onSelectPage: (pageId: string | undefined) => void;
  page: Page;
  pageValidation?: PageValidation;
}) {
  const mechanism = getMechanismTemplate(page.mechanism.templateId);
  const missingSlots = pageValidation?.missingSlots.length ?? 0;
  const semanticWarnings = pageValidation?.semanticWarnings.length ?? 0;
  const status = pageValidation?.computedStatus ?? "draft";
  const projectAssetCount = collectPageAssetRefs(page).filter(
    (ref) => ref.source === "project"
  ).length;
  const detail = [
    mechanism?.name ?? page.mechanism.templateId,
    `${projectAssetCount} 素材`,
    missingSlots > 0 ? `缺 ${missingSlots}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <button
      className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-md border px-2.5 py-2 text-left text-xs transition-colors ${
        isSelected
          ? "border-primary/35 bg-primary/5"
          : "border-transparent hover:border-border hover:bg-muted/60"
      }`}
      type="button"
      onClick={() => onSelectPage(page.id)}
    >
      <span
        className={`grid size-5 place-items-center rounded border text-[0.65rem] font-semibold ${
          isSelected
            ? "border-primary/40 bg-background text-primary"
            : "border-border bg-background text-foreground"
        }`}
      >
        {page.order + 1}
      </span>
      <span className="grid min-w-0 gap-0.5">
        <span className="truncate font-medium text-foreground">
          {page.title.value || "未命名页面"}
        </span>
        <span className="flex min-w-0 flex-wrap gap-x-1.5 gap-y-0.5">
          <span className="truncate text-muted-foreground">{detail}</span>
          {semanticWarnings > 0 ? (
            <span className="shrink-0 text-amber-600">
              警 {semanticWarnings}
            </span>
          ) : null}
        </span>
        <span className="text-[0.65rem] text-muted-foreground">
          {pageStatusLabels[status]}
        </span>
      </span>
    </button>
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
