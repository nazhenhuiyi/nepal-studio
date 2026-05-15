import { ipcRenderer } from "electron";
import { chatIpcChannels } from "@shared/ipc/channels";
import type {
  ConversationContext,
  NepalChatApi,
  RunProgressEvent,
  RunTurnPayload,
  SaveChatImageAttachmentPayload,
} from "@shared/types";

export const nepalChatApi: NepalChatApi = {
  bootstrapWorkspace() {
    return ipcRenderer.invoke(chatIpcChannels.bootstrapWorkspace);
  },
  listConversations(projectId: string) {
    return ipcRenderer.invoke(chatIpcChannels.listConversations, projectId);
  },
  startConversation(projectId: string, context: ConversationContext) {
    return ipcRenderer.invoke(
      chatIpcChannels.startConversation,
      projectId,
      context
    );
  },
  loadConversation(projectId: string, conversationId: string) {
    return ipcRenderer.invoke(
      chatIpcChannels.loadConversation,
      projectId,
      conversationId
    );
  },
  openConversationCodexJsonl(projectId: string, conversationId: string) {
    return ipcRenderer.invoke(
      chatIpcChannels.openConversationCodexJsonl,
      projectId,
      conversationId
    );
  },
  saveImageAttachments(
    projectId: string,
    files: SaveChatImageAttachmentPayload[]
  ) {
    return ipcRenderer.invoke(
      chatIpcChannels.saveImageAttachments,
      projectId,
      files
    );
  },
  runTurn(payload: RunTurnPayload, onProgress?: (event: RunProgressEvent) => void) {
    if (typeof onProgress !== "function") {
      return ipcRenderer.invoke(chatIpcChannels.runTurn, payload);
    }

    const requestId = createRequestId();
    const listener = (_event: Electron.IpcRendererEvent, message: unknown) => {
      if (!isRecord(message) || message.requestId !== requestId) {
        return;
      }

      onProgress(message.event as RunProgressEvent);
    };

    ipcRenderer.on(chatIpcChannels.runTurnProgress, listener);

    return ipcRenderer
      .invoke(chatIpcChannels.runTurn, {
        ...payload,
        requestId,
      })
      .finally(() => {
        ipcRenderer.removeListener(chatIpcChannels.runTurnProgress, listener);
      });
  },
  restoreRun(projectId: string, runId: string) {
    return ipcRenderer.invoke(chatIpcChannels.restoreRun, projectId, runId);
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
