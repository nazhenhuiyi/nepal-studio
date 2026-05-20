import { dialog, ipcMain } from "electron";
import path from "node:path";
import { projectIpcChannels } from "@shared/ipc/channels";
import { createProject } from "../project/create-project";
import {
  readProjectNote,
  writeProjectNote,
} from "../project/project-note-store";
import {
  assertInsideDirectory,
  assertProjectId,
  ensureProjectScaffold,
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
import { readProject } from "../project/read-project";
import { writeProject } from "../project/write-project";

function notImplemented(action: string): never {
  throw new Error(`${action} is scaffolded but not implemented yet.`);
}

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
    readProject(getNepalDataDirectory(), projectId)
  );
  ipcMain.handle(projectIpcChannels.writeProject, (_event, projectId, document) =>
    writeProject(getNepalDataDirectory(), projectId, document)
  );
  ipcMain.handle(projectIpcChannels.importAssets, () =>
    notImplemented("importAssets")
  );
  ipcMain.handle(projectIpcChannels.readNote, (_event, projectId, notePath) =>
    readProjectNote(getNepalDataDirectory(), projectId, notePath)
  );
  ipcMain.handle(
    projectIpcChannels.writeNote,
    (_event, projectId, notePath, content) =>
      writeProjectNote(getNepalDataDirectory(), projectId, notePath, content)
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
  await ensureProjectScaffold(projectDirectory, path.basename(projectDirectory));

  return readProjectHandle(dataDirectory, projectDirectory);
}
