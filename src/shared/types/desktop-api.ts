import type { WorkspaceTab } from "./chat";
import type { NepalProjectDocument } from "./project";
import type { ProjectValidation } from "./validation";

export type ProjectWorkspaceState = {
  currentTab: WorkspaceTab;
  pageId?: string;
  chatPanel?: {
    width?: number;
    collapsed?: boolean;
  };
};

export type ProjectHandle = {
  id: string;
  name: string;
  rootPath: string;
  workspaceState?: ProjectWorkspaceState;
};

export type CreateProjectInput = {
  name: string;
  parentDirectory?: string;
};

export type NepalDesktopApi = {
  loadLastProject(): Promise<ProjectHandle | null>;
  createProject(input: CreateProjectInput): Promise<ProjectHandle>;
  openProject(): Promise<ProjectHandle | null>;
  rememberProjectWorkspaceState(
    projectId: string,
    workspaceState: ProjectWorkspaceState
  ): Promise<void>;
  readProject(projectId: string): Promise<NepalProjectDocument>;
  writeProject(
    projectId: string,
    document: NepalProjectDocument
  ): Promise<ProjectValidation>;
};
