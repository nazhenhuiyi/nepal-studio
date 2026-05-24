import { dialog, ipcMain } from "electron";
import path from "node:path";
import { projectIpcChannels } from "@shared/ipc/channels";
import { createProject } from "../project/create-project";
import {
  assertInsideDirectory,
  assertProjectId,
  ensureProjectsDirectory,
  getNepalDataDirectory,
  getProjectsDirectory,
  readProjectHandle,
} from "../project/project-paths";
import {
  loadLastProject,
  loadProjectWorkspaceState,
  rememberLastProject,
  rememberProjectWorkspaceState,
} from "../project/project-state-store";
import {
  readProjectDocument,
  writeProjectDocument,
} from "../project/project-document-store";
import { deleteProjectAsset } from "../project/delete-project-asset";

export function registerProjectIpc() {
  ipcMain.handle(projectIpcChannels.loadLastProject, () =>
    loadLastProject(getNepalDataDirectory())
  );
  ipcMain.handle(projectIpcChannels.createProject, async (_event, input) => {
    const dataDirectory = getNepalDataDirectory();
    const project = await createProject(dataDirectory, input);

    await rememberLastProject(dataDirectory, project.id);

    return project;
  });
  ipcMain.handle(projectIpcChannels.openProject, async () => {
    const dataDirectory = getNepalDataDirectory();
    const project = await openProject(dataDirectory);

    if (project) {
      await rememberLastProject(dataDirectory, project.id);
      const workspaceState = await loadProjectWorkspaceState(
        dataDirectory,
        project.id
      );

      return workspaceState ? { ...project, workspaceState } : project;
    }

    return project;
  });
  ipcMain.handle(
    projectIpcChannels.rememberWorkspaceState,
    (_event, projectId, workspaceState) =>
      rememberProjectWorkspaceState(
        getNepalDataDirectory(),
        projectId,
        workspaceState
      )
  );
  ipcMain.handle(projectIpcChannels.readProject, (_event, projectId) =>
    readProjectDocument(getNepalDataDirectory(), projectId)
  );
  ipcMain.handle(projectIpcChannels.writeProject, async (_event, projectId, document) =>
    (await writeProjectDocument(getNepalDataDirectory(), projectId, document))
      .validation
  );
  ipcMain.handle(
    projectIpcChannels.deleteProjectAsset,
    (_event, projectId, assetId) =>
      deleteProjectAsset(getNepalDataDirectory(), projectId, assetId)
  );
}

async function openProject(dataDirectory: string) {
  const projectsDirectory = await ensureProjectsDirectory(dataDirectory);
  const result = await dialog.showOpenDialog({
    title: "选择记忆书项目",
    buttonLabel: "加载",
    defaultPath: projectsDirectory,
    properties: ["openDirectory"],
  });

  if (result.canceled || !result.filePaths[0]) {
    return null;
  }

  const projectDirectory = path.resolve(result.filePaths[0]);

  if (projectDirectory === path.resolve(getProjectsDirectory(dataDirectory))) {
    throw new Error("请选择 projects 目录下的某个记忆书项目文件夹。");
  }

  assertInsideDirectory(projectDirectory, projectsDirectory);
  assertProjectId(path.basename(projectDirectory));

  return readProjectHandle(dataDirectory, projectDirectory);
}
