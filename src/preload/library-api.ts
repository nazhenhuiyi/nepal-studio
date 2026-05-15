import { ipcRenderer } from "electron";
import { libraryIpcChannels } from "@shared/ipc/channels";
import type {
  LibraryRunTurnPayload,
  NepalLibraryApi,
  RunProgressEvent,
  SaveChatImageAttachmentPayload,
} from "@shared/types";

export const nepalLibraryApi: NepalLibraryApi = {
  saveImageAttachments(files: SaveChatImageAttachmentPayload[]) {
    return ipcRenderer.invoke(libraryIpcChannels.saveImageAttachments, files);
  },
  listAssets() {
    return ipcRenderer.invoke(libraryIpcChannels.listAssets);
  },
  listConversations() {
    return ipcRenderer.invoke(libraryIpcChannels.listConversations);
  },
  loadConversation(conversationId: string) {
    return ipcRenderer.invoke(
      libraryIpcChannels.loadConversation,
      conversationId
    );
  },
  runTurn(
    payload: LibraryRunTurnPayload,
    onProgress?: (event: RunProgressEvent) => void
  ) {
    if (typeof onProgress !== "function") {
      return ipcRenderer.invoke(libraryIpcChannels.runTurn, payload);
    }

    const requestId = createRequestId();
    const listener = (_event: Electron.IpcRendererEvent, message: unknown) => {
      if (!isRecord(message) || message.requestId !== requestId) {
        return;
      }

      onProgress(message.event as RunProgressEvent);
    };

    ipcRenderer.on(libraryIpcChannels.runTurnProgress, listener);

    return ipcRenderer
      .invoke(libraryIpcChannels.runTurn, {
        ...payload,
        requestId,
      })
      .finally(() => {
        ipcRenderer.removeListener(
          libraryIpcChannels.runTurnProgress,
          listener
        );
      });
  },
  addAssetToProject(projectId: string, assetId: string) {
    return ipcRenderer.invoke(
      libraryIpcChannels.addAssetToProject,
      projectId,
      assetId
    );
  },
};

function createRequestId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `request_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
