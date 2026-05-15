import { ipcRenderer } from "electron";
import { projectIpcChannels } from "@shared/ipc/channels";
import type {
  CreateProjectInput,
  FileImportInput,
  NepalDesktopApi,
  NepalProjectDocument,
  NotePath,
} from "@shared/types";

export const nepalApi: NepalDesktopApi = {
  loadLastProject() {
    return ipcRenderer.invoke(projectIpcChannels.loadLastProject);
  },
  createProject(input: CreateProjectInput) {
    return ipcRenderer.invoke(projectIpcChannels.createProject, input);
  },
  openProject() {
    return ipcRenderer.invoke(projectIpcChannels.openProject);
  },
  rememberProjectWorkspaceState(projectId, workspaceState) {
    return ipcRenderer.invoke(
      projectIpcChannels.rememberWorkspaceState,
      projectId,
      workspaceState
    );
  },
  readProject(projectId: string) {
    return ipcRenderer.invoke(projectIpcChannels.readProject, projectId);
  },
  writeProject(projectId: string, document: NepalProjectDocument) {
    return ipcRenderer.invoke(
      projectIpcChannels.writeProject,
      projectId,
      document
    );
  },
  importAssets(projectId: string, files: FileImportInput[]) {
    return ipcRenderer.invoke(projectIpcChannels.importAssets, projectId, files);
  },
  readNote(projectId: string, path: NotePath) {
    return ipcRenderer.invoke(projectIpcChannels.readNote, projectId, path);
  },
  writeNote(projectId: string, path: NotePath, content: string) {
    return ipcRenderer.invoke(
      projectIpcChannels.writeNote,
      projectId,
      path,
      content
    );
  },
};
