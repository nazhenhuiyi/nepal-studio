import { ipcMain } from "electron";
import { projectIpcChannels } from "@shared/ipc/channels";

function notImplemented(action: string): never {
  throw new Error(`${action} is scaffolded but not implemented yet.`);
}

export function registerProjectIpc() {
  ipcMain.handle(projectIpcChannels.createProject, () =>
    notImplemented("createProject")
  );
  ipcMain.handle(projectIpcChannels.openProject, () =>
    notImplemented("openProject")
  );
  ipcMain.handle(projectIpcChannels.readProject, () =>
    notImplemented("readProject")
  );
  ipcMain.handle(projectIpcChannels.writeProject, () =>
    notImplemented("writeProject")
  );
  ipcMain.handle(projectIpcChannels.importAssets, () =>
    notImplemented("importAssets")
  );
  ipcMain.handle(projectIpcChannels.readNote, () =>
    notImplemented("readNote")
  );
  ipcMain.handle(projectIpcChannels.writeNote, () =>
    notImplemented("writeNote")
  );
}

