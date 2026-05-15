import { ipcMain } from "electron";
import { libraryIpcChannels } from "@shared/ipc/channels";
import {
  addLibraryAssetToProject,
  listLibraryAssets,
  listLibraryConversations,
  loadLibraryConversation,
  runLibraryTurn,
  saveLibraryImageAttachments,
} from "../library/nepal-library";
import { getNepalDataDirectory } from "../project/project-paths";

export function registerLibraryIpc() {
  ipcMain.handle(libraryIpcChannels.saveImageAttachments, (_event, files) =>
    saveLibraryImageAttachments(getNepalDataDirectory(), files)
  );
  ipcMain.handle(libraryIpcChannels.listAssets, () =>
    listLibraryAssets(getNepalDataDirectory())
  );
  ipcMain.handle(libraryIpcChannels.listConversations, () =>
    listLibraryConversations(getNepalDataDirectory())
  );
  ipcMain.handle(libraryIpcChannels.loadConversation, (_event, conversationId) =>
    loadLibraryConversation(getNepalDataDirectory(), conversationId)
  );
  ipcMain.handle(libraryIpcChannels.runTurn, (event, payload) => {
    const requestId =
      isRecord(payload) && typeof payload.requestId === "string"
        ? payload.requestId
        : null;

    return runLibraryTurn(getNepalDataDirectory(), payload, {
      onProgress: requestId
        ? (progressEvent) => {
            event.sender.send(libraryIpcChannels.runTurnProgress, {
              requestId,
              event: progressEvent,
            });
          }
        : undefined,
    });
  });
  ipcMain.handle(
    libraryIpcChannels.addAssetToProject,
    (_event, projectId, assetId) =>
      addLibraryAssetToProject(getNepalDataDirectory(), projectId, assetId)
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
