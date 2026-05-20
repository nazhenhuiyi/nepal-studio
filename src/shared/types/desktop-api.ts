import type { Asset } from "./asset";
import type { ProjectNotePath } from "../data/project-notes";
import type { WorkspaceTab } from "./chat";
import type { NepalProjectDocument } from "./project";
import type { ProjectValidation } from "./validation";

export type ProjectWorkspaceState = {
  currentTab: WorkspaceTab;
  pageId?: string;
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

export type FileImportInput = {
  name: string;
  path: string;
  mimeType: string;
  sizeBytes?: number;
};

export type NotePath = ProjectNotePath;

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
  importAssets(projectId: string, files: FileImportInput[]): Promise<Asset[]>;
  readNote(projectId: string, path: NotePath): Promise<string>;
  writeNote(
    projectId: string,
    path: NotePath,
    content: string
  ): Promise<void>;
};
