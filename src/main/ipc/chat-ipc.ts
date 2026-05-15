import { app, ipcMain, shell } from "electron";
import path from "node:path";
import { chatIpcChannels } from "@shared/ipc/channels";
import {
  bootstrapChatWorkspace,
  listConversations,
  loadConversation,
  resolveConversationCodexSessionPath,
  restoreRun,
  runChatTurn,
  saveChatImageAttachments,
  startConversation,
} from "../chat/nepal-chat";

export function registerChatIpc() {
  ipcMain.handle(chatIpcChannels.bootstrapWorkspace, () =>
    bootstrapChatWorkspace(getNepalDataDirectory())
  );
  ipcMain.handle(chatIpcChannels.listConversations, (_event, projectId) =>
    listConversations(getNepalDataDirectory(), projectId)
  );
  ipcMain.handle(chatIpcChannels.startConversation, (_event, projectId, context) =>
    startConversation(getNepalDataDirectory(), projectId, context)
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
  ipcMain.handle(chatIpcChannels.saveImageAttachments, (_event, projectId, files) =>
    saveChatImageAttachments(getNepalDataDirectory(), projectId, files)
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
  ipcMain.handle(chatIpcChannels.restoreRun, (_event, projectId, runId) =>
    restoreRun(getNepalDataDirectory(), projectId, runId)
  );
}

function getNepalDataDirectory() {
  const overrideDirectory = process.env.NEPAL_STUDIO_DATA_DIR?.trim();

  if (overrideDirectory) {
    if (!path.isAbsolute(overrideDirectory)) {
      throw new Error("NEPAL_STUDIO_DATA_DIR must be an absolute path.");
    }

    return overrideDirectory;
  }

  return path.join(app.getPath("home"), ".nepal-studio");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

