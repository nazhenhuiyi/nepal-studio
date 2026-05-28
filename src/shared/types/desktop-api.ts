import type { WorkspaceTab } from "./chat";
import type { ProjectNotePath } from "../data/project-notes";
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

export type DeleteProjectAssetResult = {
  document: NepalProjectDocument;
  validation: ProjectValidation;
  deletedFilePaths: string[];
  updatedNotePaths: string[];
  warnings: string[];
  stats: {
    removedAssets: number;
    removedPageReferences: number;
    removedSourceIds: number;
    unlinkedLibraryAsset: boolean;
  };
};

export type ProjectNotes = Partial<Record<ProjectNotePath, string>>;

export type PublishedBookPayload = {
  schemaVersion: 1;
  document: NepalProjectDocument;
  exportedAt: string;
  projectTitle: string;
};

export type PublishProjectInput = {
  projectId: string;
  projectTitle: string;
  document: NepalProjectDocument;
};

export type PublishProjectResult = {
  outputPath: string;
  indexPath: string;
  warnings: string[];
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
  readProjectNotes(projectId: string): Promise<ProjectNotes>;
  writeProject(
    projectId: string,
    document: NepalProjectDocument
  ): Promise<ProjectValidation>;
  deleteProjectAsset(
    projectId: string,
    assetId: string
  ): Promise<DeleteProjectAssetResult>;
  publishProject(input: PublishProjectInput): Promise<PublishProjectResult>;
};
