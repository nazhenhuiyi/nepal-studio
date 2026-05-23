import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  listConversations,
  loadConversation,
  runChatTurn,
  type ChatCodexRunner,
} from "../src/main/chat/nepal-chat";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import type { RunProgressEvent } from "../src/shared/types";

describe("chat runner boundary", () => {
  it("runs a turn through an injected Codex runner", async () => {
    const { dataDirectory, projectId, projectDirectory } =
      await createProjectFixture();
    const progressEvents: RunProgressEvent[] = [];
    const seenPayloads: Parameters<ChatCodexRunner>[0][] = [];
    const fakeRunner: ChatCodexRunner = async (payload) => {
      seenPayloads.push(payload);
      payload.onProgress?.({
        id: "progress_fake",
        kind: "message",
        status: "completed",
        title: "fake complete",
        createdAt: "2026-05-17T00:00:00.000Z",
      });

      return {
        value: {
          action: "question",
          reply: "还需要确认收件人。",
          summary: "询问收件人",
        },
        threadId: "thread-123",
        sessionPath: "/tmp/thread-123.jsonl",
        usage: null,
        changedFiles: ["notes/brief.md"],
      };
    };

    const result = await runChatTurn(
      dataDirectory,
      {
        projectId,
        conversationId: "conv-test",
        userRequest: "帮我整理一下 brief",
        context: {
          projectId,
          projectTitle: "Chat Runner Test",
          projectPath: projectDirectory,
          currentTab: "Memory",
          selectionPaths: ["notes/brief.md"],
        },
        chips: [],
        attachments: [],
      },
      {
        codexRunner: fakeRunner,
        onProgress: (event) => progressEvents.push(event),
      }
    );

    expect(seenPayloads).toHaveLength(1);
    expect(seenPayloads[0]).toMatchObject({
      projectDirectory,
      attachments: [],
      resumeThreadId: undefined,
    });
    expect(seenPayloads[0]?.instruction).toContain(
      `project_path: ${projectDirectory}`
    );
    expect(progressEvents).toHaveLength(1);
    expect(result.conversation).toMatchObject({
      id: "conv-test",
      status: "active",
      codexThreadId: "thread-123",
      codexSessionPath: "/tmp/thread-123.jsonl",
      lastUserRequest: "帮我整理一下 brief",
    });
    expect(result.reply).toBe("还需要确认收件人。");
    expect(result.changedFiles).toEqual([
      {
        path: "notes/brief.md",
        kind: "update",
        source: "codex_event",
      },
    ]);
    expect(result.messages.map((message) => message.role)).toEqual([
      "user",
      "assistant",
    ]);

    await expect(listConversations(dataDirectory, projectId)).resolves.toHaveLength(
      1
    );
    await expect(
      loadConversation(dataDirectory, projectId, "conv-test")
    ).resolves.toMatchObject({
      conversation: {
        id: "conv-test",
        codexThreadId: "thread-123",
      },
      messages: [
        { role: "user", content: "帮我整理一下 brief" },
        { role: "assistant", content: "还需要确认收件人。" },
      ],
    });
  });

  it("forwards destructive wording to the injected Codex runner", async () => {
    const { dataDirectory, projectId, projectDirectory } =
      await createProjectFixture();
    let runnerCalled = false;
    const fakeRunner: ChatCodexRunner = async () => {
      runnerCalled = true;

      return {
        value: {
          action: "question",
          reply: "我会先确认修改范围。",
          summary: "确认修改范围",
        },
        threadId: "thread-destructive",
        sessionPath: "/tmp/thread-destructive.jsonl",
        usage: null,
        changedFiles: [],
      };
    };

    const result = await runChatTurn(
      dataDirectory,
      {
        projectId,
        conversationId: "conv-destructive",
        userRequest: "不要删除内容，只帮我检查安排",
        context: {
          projectId,
          projectTitle: "Chat Runner Test",
          projectPath: projectDirectory,
          currentTab: "Arrangement",
          selectionPaths: [],
        },
        chips: [],
        attachments: [],
      },
      { codexRunner: fakeRunner }
    );

    expect(runnerCalled).toBe(true);
    expect(result.conversation.status).toBe("active");
    expect(result.conversation.codexThreadId).toBe("thread-destructive");
    expect(result.changedFiles).toEqual([]);
    expect(result.reply).toBe("我会先确认修改范围。");
  });
});

async function createProjectFixture() {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-chat-"));
  const projectId = "chat-runner-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "Chat Runner Test", projectId);

  return { dataDirectory, projectId, projectDirectory };
}
