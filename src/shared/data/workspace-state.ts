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
  const chatPanel = normalizeChatPanelState(value.chatPanel);

  return {
    currentTab,
    ...(pageId ? { pageId } : {}),
    ...(chatPanel ? { chatPanel } : {}),
  };
}

function normalizeChatPanelState(value: unknown): ProjectWorkspaceState["chatPanel"] | null {
  if (!isRecord(value)) {
    return null;
  }

  const width = normalizeChatPanelWidth(value.width);
  const collapsed =
    typeof value.collapsed === "boolean" ? value.collapsed : undefined;

  if (typeof width === "undefined" && typeof collapsed === "undefined") {
    return null;
  }

  return {
    ...(typeof width === "undefined" ? {} : { width }),
    ...(typeof collapsed === "undefined" ? {} : { collapsed }),
  };
}

function normalizeChatPanelWidth(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return undefined;
  }

  return Math.min(Math.max(Math.round(value), 1), 2000);
}

export function normalizeWorkspaceTab(value: unknown): WorkspaceTab | null {
  return typeof value === "string" &&
    WORKSPACE_TABS.includes(value as WorkspaceTab)
    ? (value as WorkspaceTab)
    : null;
}
