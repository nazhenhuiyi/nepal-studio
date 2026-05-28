import { ipcRenderer } from "electron";
import { projectIpcChannels } from "@shared/ipc/channels";
import type {
  CreateProjectInput,
  NepalDesktopApi,
  NepalProjectDocument,
  PublishProjectInput,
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
  readProjectNotes(projectId: string) {
    return ipcRenderer.invoke(projectIpcChannels.readProjectNotes, projectId);
  },
  writeProject(projectId: string, document: NepalProjectDocument) {
    return ipcRenderer.invoke(
      projectIpcChannels.writeProject,
      projectId,
      document
    );
  },
  deleteProjectAsset(projectId: string, assetId: string) {
    return ipcRenderer.invoke(
      projectIpcChannels.deleteProjectAsset,
      projectId,
      assetId
    );
  },
  publishProject(input: PublishProjectInput) {
    return ipcRenderer.invoke(projectIpcChannels.publishProject, input);
  },
};
