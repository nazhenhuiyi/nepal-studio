import type { ChatMessage } from "@shared/types/chat";
import { formatError } from "./workbench-chat-state";

export const CODEX_FAILURE_REFRESH_NOTICE =
  "本轮可能已有部分写入，已尝试刷新项目数据。";

export async function appendCodexTurnFailureMessage({
  conversationId,
  error,
  now = () => new Date(),
  projectId,
  reloadProjectData,
  setMessages,
}: {
  conversationId: string;
  error: unknown;
  now?: () => Date;
  projectId: string;
  reloadProjectData: (projectId: string) => Promise<unknown>;
  setMessages: (
    updater: (currentMessages: ChatMessage[]) => ChatMessage[]
  ) => void;
}) {
  try {
    await reloadProjectData(projectId);
  } catch {
    // Preserve the original Codex error in the chat message.
  }

  const createdAt = now();
  setMessages((currentMessages) => [
    ...currentMessages,
    {
      id: `error-${createdAt.getTime()}`,
      role: "assistant",
      content: `${formatError(
        error,
        "Codex 对话失败。"
      )}\n\n${CODEX_FAILURE_REFRESH_NOTICE}`,
      createdAt: createdAt.toISOString(),
      conversationId,
    },
  ]);
}
