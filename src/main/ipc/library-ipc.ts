import { ipcMain } from "electron";
import { libraryIpcChannels } from "@shared/ipc/channels";
import {
  addLibraryAssetToProject,
  listLibraryAssets,
} from "../library/nepal-library";
import { getNepalDataDirectory } from "../project/project-paths";

export function registerLibraryIpc() {
  ipcMain.handle(libraryIpcChannels.listAssets, () =>
    listLibraryAssets(getNepalDataDirectory())
  );
  ipcMain.handle(
    libraryIpcChannels.addAssetToProject,
    (_event, projectId, assetId) =>
      addLibraryAssetToProject(getNepalDataDirectory(), projectId, assetId)
  );
}
