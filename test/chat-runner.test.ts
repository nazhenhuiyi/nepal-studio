import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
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
    const codexHome = useTempCodexHome(dataDirectory);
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
      const sessionPath = await writeChatSessionJsonl({
        action: "question",
        changedFiles: [path.join(projectDirectory, "notes", "brief.md")],
        codexHome: codexHome.path,
        instruction: payload.instruction,
        reply: "还需要确认收件人。",
        summary: "询问收件人",
        threadId: "thread-123",
      });

      return {
        value: {
          action: "question",
          reply: "还需要确认收件人。",
          summary: "询问收件人",
        },
        threadId: "thread-123",
        sessionPath,
        usage: null,
        changedFiles: [],
      };
    };

    try {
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
        lastUserRequest: "帮我整理一下 brief",
      });
      expect(result.conversation.codexSessionPath).toContain("thread-123.jsonl");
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

      await expect(
        listConversations(dataDirectory, projectId)
      ).resolves.toHaveLength(1);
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
    } finally {
      codexHome.restore();
    }
  });

  it("forwards destructive wording to the injected Codex runner", async () => {
    const { dataDirectory, projectId, projectDirectory } =
      await createProjectFixture();
    const codexHome = useTempCodexHome(dataDirectory);
    let runnerCalled = false;
    const fakeRunner: ChatCodexRunner = async (payload) => {
      runnerCalled = true;
      const sessionPath = await writeChatSessionJsonl({
        action: "question",
        codexHome: codexHome.path,
        instruction: payload.instruction,
        reply: "我会先确认修改范围。",
        summary: "确认修改范围",
        threadId: "thread-destructive",
      });

      return {
        value: {
          action: "question",
          reply: "我会先确认修改范围。",
          summary: "确认修改范围",
        },
        threadId: "thread-destructive",
        sessionPath,
        usage: null,
        changedFiles: [],
      };
    };

    try {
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
    } finally {
      codexHome.restore();
    }
  });
});

async function createProjectFixture() {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-chat-"));
  const projectId = "chat-runner-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "Chat Runner Test", projectId);

  return { dataDirectory, projectId, projectDirectory };
}

function useTempCodexHome(dataDirectory: string) {
  const previousCodexHome = process.env.CODEX_HOME;
  const codexHome = path.join(dataDirectory, "codex-home");

  process.env.CODEX_HOME = codexHome;

  return {
    path: codexHome,
    restore() {
      if (previousCodexHome === undefined) {
        delete process.env.CODEX_HOME;
      } else {
        process.env.CODEX_HOME = previousCodexHome;
      }
    },
  };
}

async function writeChatSessionJsonl({
  action,
  changedFiles = [],
  codexHome,
  instruction,
  reply,
  summary,
  threadId,
}: {
  action: "updated" | "question" | "suggestion";
  changedFiles?: string[];
  codexHome: string;
  instruction: string;
  reply: string;
  summary: string;
  threadId: string;
}) {
  const sessionPath = path.join(
    codexHome,
    "sessions",
    "2026",
    "05",
    "17",
    `rollout-2026-05-17T00-00-00-${threadId}.jsonl`
  );
  const entries = [
    event("2026-05-17T00:00:00.000Z", {
      type: "user_message",
      message: instruction,
      images: [],
      local_images: [],
    }),
    ...changedFiles.map((filePath) =>
      event("2026-05-17T00:00:01.000Z", {
        type: "patch_apply_end",
        success: true,
        changes: { [filePath]: { type: "update" } },
      })
    ),
    event("2026-05-17T00:00:02.000Z", {
      type: "agent_message",
      phase: "final_answer",
      message: JSON.stringify({ action, reply, summary }),
    }),
  ];

  await mkdir(path.dirname(sessionPath), { recursive: true });
  await writeFile(
    sessionPath,
    `${entries.map((entry) => JSON.stringify(entry)).join("\n")}\n`,
    "utf8"
  );

  return sessionPath;
}

function event(timestamp: string, payload: Record<string, unknown>) {
  return {
    timestamp,
    type: "event_msg",
    payload,
  };
}
