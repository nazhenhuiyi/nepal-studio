import type { ProjectWorkspaceState } from "../types/desktop-api";
import { WORKSPACE_TABS, type WorkspaceTab } from "../types/chat";
import { isProjectId } from "./project-id";
import { isRecord } from "./record";

export function normalizeProjectWorkspaceStates(value: unknown) {
  if (!isRecord(value)) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(value)
      .filter(([projectId]) => isProjectId(projectId))
      .map(([projectId, workspaceState]) => [
        projectId,
        normalizeProjectWorkspaceState(workspaceState),
      ])
      .filter(
        (entry): entry is [string, ProjectWorkspaceState] => entry[1] !== null
      )
  );
}

export function normalizeProjectWorkspaceState(
  value: unknown
): ProjectWorkspaceState | null {
  if (!isRecord(value)) {
    return null;
  }

  const currentTab = normalizeWorkspaceTab(value.currentTab);

  if (!currentTab) {
    return null;
  }

  const pageId =
    typeof value.pageId === "string" ? value.pageId.trim().slice(0, 120) : "";

  return {
    currentTab,
    ...(pageId ? { pageId } : {}),
  };
}

export function normalizeWorkspaceTab(value: unknown): WorkspaceTab | null {
  return typeof value === "string" &&
    WORKSPACE_TABS.includes(value as WorkspaceTab)
    ? (value as WorkspaceTab)
    : null;
}
