import type {
  NepalProjectDocument,
  ProjectWorkspaceState,
} from "@shared/types";
import type { WorkspaceTab } from "@shared/types/chat";
import { DEFAULT_WORKSPACE_TAB } from "@shared/types/chat";

export function cloneProjectDocument(
  document: NepalProjectDocument
): NepalProjectDocument {
  if (typeof structuredClone === "function") {
    return structuredClone(document);
  }

  return JSON.parse(JSON.stringify(document)) as NepalProjectDocument;
}

export function workspaceStateForView(
  currentTab: WorkspaceTab,
  pageId: string | undefined,
  chatPanelState: NonNullable<ProjectWorkspaceState["chatPanel"]>
): ProjectWorkspaceState {
  return {
    currentTab,
    ...(pageId ? { pageId } : {}),
    ...(Object.keys(chatPanelState).length > 0
      ? { chatPanel: chatPanelState }
      : {}),
  };
}

export function restoreWorkspaceState(
  workspaceState: ProjectWorkspaceState | undefined,
  projectDocument: NepalProjectDocument
): ProjectWorkspaceState {
  const pageId = projectDocument.pages.some(
    (page) => page.id === workspaceState?.pageId
  )
    ? workspaceState?.pageId
    : undefined;

  return {
    currentTab: workspaceState?.currentTab ?? DEFAULT_WORKSPACE_TAB,
    ...(pageId ? { pageId } : {}),
    ...(workspaceState?.chatPanel ? { chatPanel: workspaceState.chatPanel } : {}),
  };
}

export function areChatPanelStatesEqual(
  currentState: NonNullable<ProjectWorkspaceState["chatPanel"]>,
  nextState: NonNullable<ProjectWorkspaceState["chatPanel"]>
) {
  return (
    currentState.width === nextState.width &&
    currentState.collapsed === nextState.collapsed
  );
}
