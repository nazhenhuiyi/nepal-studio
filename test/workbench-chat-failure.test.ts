import { describe, expect, it, vi } from "vitest";
import {
  appendCodexTurnFailureMessage,
  CODEX_FAILURE_REFRESH_NOTICE,
} from "../src/renderer/app/workbench-chat-failure";
import type { ChatMessage } from "../src/shared/types/chat";

describe("appendCodexTurnFailureMessage", () => {
  it("refreshes project data and preserves the user message before appending the error", async () => {
    const reloadProjectData = vi.fn(async () => ({ ok: true }));
    const failureDate = new Date("2026-05-31T10:01:00.000Z");
    let messages: ChatMessage[] = [
      {
        id: "user-1",
        role: "user",
        content: "请继续优化这页",
        createdAt: "2026-05-31T10:00:00.000Z",
        conversationId: "conv-1",
      },
    ];

    await appendCodexTurnFailureMessage({
      conversationId: "conv-1",
      error: new Error("runner failed"),
      now: () => failureDate,
      projectId: "project-1",
      reloadProjectData,
      setMessages: (updater) => {
        messages = updater(messages);
      },
    });

    expect(reloadProjectData).toHaveBeenCalledWith("project-1");
    expect(messages).toHaveLength(2);
    expect(messages[0]).toMatchObject({
      role: "user",
      content: "请继续优化这页",
    });
    expect(messages[1]).toMatchObject({
      id: `error-${failureDate.getTime()}`,
      role: "assistant",
      conversationId: "conv-1",
      createdAt: "2026-05-31T10:01:00.000Z",
    });
    expect(messages[1]?.content).toContain("runner failed");
    expect(messages[1]?.content).toContain(CODEX_FAILURE_REFRESH_NOTICE);
  });

  it("still appends the original Codex error if the refresh also fails", async () => {
    const reloadProjectData = vi.fn(async () => {
      throw new Error("refresh failed");
    });
    let messages: ChatMessage[] = [];

    await appendCodexTurnFailureMessage({
      conversationId: "conv-1",
      error: new Error("codex failed"),
      now: () => new Date("2026-05-31T10:02:00.000Z"),
      projectId: "project-1",
      reloadProjectData,
      setMessages: (updater) => {
        messages = updater(messages);
      },
    });

    expect(reloadProjectData).toHaveBeenCalledWith("project-1");
    expect(messages).toHaveLength(1);
    expect(messages[0]?.content).toContain("codex failed");
    expect(messages[0]?.content).not.toContain("refresh failed");
    expect(messages[0]?.content).toContain(CODEX_FAILURE_REFRESH_NOTICE);
  });
});
