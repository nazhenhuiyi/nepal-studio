import { ipcMain, shell } from "electron";
import { chatIpcChannels } from "@shared/ipc/channels";
import {
  listConversations,
  loadConversation,
  resolveConversationCodexSessionPath,
  runChatTurn,
  saveChatImageAttachments,
} from "../chat/nepal-chat";
import { getNepalDataDirectory } from "../project/project-paths";

export function registerChatIpc() {
  ipcMain.handle(chatIpcChannels.listConversations, (_event, projectId) =>
    listConversations(getNepalDataDirectory(), projectId)
  );
  ipcMain.handle(chatIpcChannels.loadConversation, (_event, projectId, conversationId) =>
    loadConversation(getNepalDataDirectory(), projectId, conversationId)
  );
  ipcMain.handle(
    chatIpcChannels.openConversationCodexJsonl,
    async (_event, projectId, conversationId) => {
      const codexJsonlPath = await resolveConversationCodexSessionPath(
        getNepalDataDirectory(),
        projectId,
        conversationId
      );
      const error = await shell.openPath(codexJsonlPath);

      if (error) {
        throw new Error(error);
      }

      return codexJsonlPath;
    }
  );
  ipcMain.handle(chatIpcChannels.saveImageAttachments, (_event, projectId, files, mode) =>
    saveChatImageAttachments(getNepalDataDirectory(), projectId, files, mode)
  );
  ipcMain.handle(chatIpcChannels.runTurn, (event, payload) => {
    const requestId =
      isRecord(payload) && typeof payload.requestId === "string"
        ? payload.requestId
        : null;

    return runChatTurn(getNepalDataDirectory(), payload, {
      onProgress: requestId
        ? (progressEvent) => {
            event.sender.send(chatIpcChannels.runTurnProgress, {
              requestId,
              event: progressEvent,
            });
          }
        : undefined,
    });
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
