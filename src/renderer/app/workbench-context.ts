import { workspaceTabMetadata } from "@/components/workbench/workspaceTabs";
import type { ProjectHandle } from "@shared/types";
import type {
  CurrentProjectContext,
  WorkspaceTab,
} from "@shared/types/chat";

export function contextForProject(
  project: ProjectHandle,
  tab: WorkspaceTab,
  pageId?: string
): CurrentProjectContext {
  return {
    projectId: project.id,
    projectTitle: project.name,
    projectPath: project.rootPath,
    currentTab: tab,
    ...(pageId ? { pageId } : {}),
    selectionPaths: selectionPathsForTab(tab),
  };
}

export function contextForTab(
  currentContext: CurrentProjectContext,
  tab: WorkspaceTab
): CurrentProjectContext {
  return {
    ...currentContext,
    currentTab: tab,
    selectionPaths: selectionPathsForTab(tab),
  };
}

export function contextForChat(
  currentContext: CurrentProjectContext,
  tab: WorkspaceTab
): CurrentProjectContext {
  return {
    projectId: currentContext.projectId,
    projectTitle: currentContext.projectTitle,
    projectPath: currentContext.projectPath,
    currentTab: tab,
    selectionPaths: selectionPathsForTab(tab),
    ...(tab === "Arrangement" && currentContext.pageId
      ? { pageId: currentContext.pageId }
      : {}),
  };
}

export function selectionPathsForTab(tab: WorkspaceTab) {
  switch (tab) {
    case "Memory":
      return ["notes/brief.md"];
    case "Assets":
      return ["notes/asset-index.md", "assets/original"];
    case "Arrangement":
      return ["notes/arrangement.md", "project.json"];
  }
}

export function formatContextTag(context: CurrentProjectContext) {
  return [
    `workspace: ${workspaceTabMetadata[context.currentTab].label}`,
    context.currentTab === "Arrangement" && context.pageId
      ? `page_id: ${context.pageId}`
      : null,
    `selected_paths: ${context.selectionPaths.join(", ") || "none"}`,
  ]
    .filter(Boolean)
    .join("\n");
}
