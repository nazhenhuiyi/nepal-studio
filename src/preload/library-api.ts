import { ipcRenderer } from "electron";
import { libraryIpcChannels } from "@shared/ipc/channels";
import type { NepalLibraryApi } from "@shared/types";

export const nepalLibraryApi: NepalLibraryApi = {
  listAssets() {
    return ipcRenderer.invoke(libraryIpcChannels.listAssets);
  },
  addAssetToProject(projectId: string, assetId: string) {
    return ipcRenderer.invoke(
      libraryIpcChannels.addAssetToProject,
      projectId,
      assetId
    );
  },
};
