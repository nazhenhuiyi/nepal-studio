import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  listConversations,
  loadConversation,
  runChatTurn,
  saveChatImageAttachments,
  type ChatCodexRunner,
} from "../src/main/chat/nepal-chat";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import {
  PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT,
  type RunProgressEvent,
} from "../src/shared/types";

describe("chat runner boundary", () => {
  it("saves uploaded project chat images as references by default", async () => {
    const { dataDirectory, projectId, projectDirectory } =
      await createProjectFixture();
    const files = Array.from({ length: PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT }, (_, index) => ({
      name: `memory-${index + 1}.png`,
      mimeType: "image/png",
      size: 4,
      content: new Uint8Array([index, 2, 3, 4]).buffer,
    }));

    const result = await saveChatImageAttachments(dataDirectory, projectId, files);
    const document = JSON.parse(
      await readFile(path.join(projectDirectory, "project.json"), "utf8")
    ) as { assets: Array<{ id: string; file?: { path?: string } }> };

    expect(result.attachments).toHaveLength(PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT);
    expect(result.assets).toHaveLength(0);
    expect(document.assets).toHaveLength(0);
    expect(result.attachments[0]).toMatchObject({
      mode: "reference",
      path: expect.stringMatching(/^assets\/references\/chat\//),
    });
    expect(result.attachments[0]?.assetId).toBeUndefined();
  });

  it("saves explicitly uploaded project chat images as project assets", async () => {
    const { dataDirectory, projectId, projectDirectory } =
      await createProjectFixture();
    const file = {
      name: "memory.png",
      mimeType: "image/png",
      size: 4,
      content: new Uint8Array([1, 2, 3, 4]).buffer,
    };

    const result = await saveChatImageAttachments(
      dataDirectory,
      projectId,
      [file],
      "project-asset"
    );
    const document = JSON.parse(
      await readFile(path.join(projectDirectory, "project.json"), "utf8")
    ) as { assets: Array<{ id: string; file?: { path?: string } }> };

    expect(result.attachments).toHaveLength(1);
    expect(result.assets).toHaveLength(1);
    expect(document.assets).toHaveLength(1);
    expect(result.attachments[0]).toMatchObject({
      mode: "project-asset",
      assetId: result.assets[0]?.id,
      path: expect.stringMatching(/^assets\/original\//),
    });
    expect(document.assets[0]).toMatchObject({
      id: result.assets[0]?.id,
      file: { path: result.attachments[0]?.path },
    });
  });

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
        changedFiles: [path.join(projectDirectory, "notes", "brief.md")],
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
      expect(seenPayloads[0]?.instruction).toContain("nepal_app_tools.applyPageDraft");
      expect(seenPayloads[0]?.instruction).toContain(
        "nepal_app_tools.applyProjectNotes"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "nepal_app_tools.getMechanismCatalog"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "nepal_app_tools.getPagesSemanticSnapshot"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "nepal_app_tools.getPageLayoutSnapshot"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "nepal_app_tools.applyPageLayoutPatch"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "nepal_app_tools.applyAssetMetadata"
      );
      expect(seenPayloads[0]?.instruction).toContain("nepal-memory-book");
      expect(seenPayloads[0]?.instruction).toContain("nepal-memory-materials");
      expect(seenPayloads[0]?.instruction).toContain(
        "nepal-memory-arrangement"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "nepal-memory-page-editor"
      );
      expect(seenPayloads[0]?.instruction).toContain("nepal-memory-share");
      expect(seenPayloads[0]?.instruction).toContain("arrangementMarkdown");
      expect(seenPayloads[0]?.instruction).toContain(
        "不要把素材 description 直接改写成页面正文"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "不要宣称 ready 或完成"
      );
      expect(seenPayloads[0]?.appTools?.bridgeEnv).toEqual({
        NEPAL_APP_TOOLS_TOKEN: expect.any(String),
        NEPAL_APP_TOOLS_URL: expect.stringMatching(/^http:\/\/127\.0\.0\.1:/),
      });
      expect(seenPayloads[0]?.appTools?.codexOptions.config).toMatchObject({
        mcp_servers: {
          nepal_app_tools: {
            args: [expect.stringMatching(/nepal-app-tools-mcp\.cjs$/)],
            command: expect.any(String),
            default_tools_approval_mode: "approve",
            env: expect.objectContaining({
              NEPAL_APP_TOOLS_TOKEN: expect.any(String),
              NEPAL_APP_TOOLS_URL: expect.stringMatching(/^http:\/\/127\.0\.0\.1:/),
            }),
          },
        },
      });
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

  it("persists the user message before the Codex turn completes", async () => {
    const { dataDirectory, projectId, projectDirectory } =
      await createProjectFixture();

    await expect(
      runChatTurn(
        dataDirectory,
        {
          projectId,
          conversationId: "conv-interrupted",
          userRequest: "第二轮开始后被中断",
          context: {
            projectId,
            projectTitle: "Chat Runner Test",
            projectPath: projectDirectory,
            currentTab: "Assets",
            selectionPaths: ["notes/asset-index.md"],
          },
          chips: [],
          attachments: [],
        },
        {
          codexRunner: async () => {
            throw new Error("interrupted");
          },
        }
      )
    ).rejects.toThrow("interrupted");

    await expect(
      loadConversation(dataDirectory, projectId, "conv-interrupted")
    ).resolves.toMatchObject({
      conversation: {
        id: "conv-interrupted",
        status: "active",
        lastUserRequest: "第二轮开始后被中断",
      },
      messages: [
        {
          role: "user",
          content: "第二轮开始后被中断",
          turnId: expect.stringMatching(/^\d{14}-[a-zA-Z0-9_-]{8}$/),
        },
      ],
    });
  });

  it("includes project asset attachment metadata in the Codex prompt", async () => {
    const { dataDirectory, projectId, projectDirectory } =
      await createProjectFixture();
    const codexHome = useTempCodexHome(dataDirectory);
    const seenPayloads: Parameters<ChatCodexRunner>[0][] = [];
    const fakeRunner: ChatCodexRunner = async (payload) => {
      seenPayloads.push(payload);
      const sessionPath = await writeChatSessionJsonl({
        action: "updated",
        codexHome: codexHome.path,
        instruction: payload.instruction,
        reply: "已查看素材。",
        summary: "查看素材",
        threadId: "thread-asset-prompt",
      });

      return {
        value: {
          action: "updated",
          reply: "已查看素材。",
          summary: "查看素材",
        },
        threadId: "thread-asset-prompt",
        sessionPath,
        usage: null,
        changedFiles: [],
      };
    };

    try {
      await runChatTurn(
        dataDirectory,
        {
          projectId,
          conversationId: "conv-asset-prompt",
          userRequest: "帮我盘点这张图",
          context: {
            projectId,
            projectTitle: "Chat Runner Test",
            projectPath: projectDirectory,
            currentTab: "Assets",
            selectionPaths: ["notes/asset-index.md", "assets/original"],
          },
          chips: [],
          attachments: [
            {
              id: "attachment-1",
              type: "image",
              mode: "project-asset",
              assetId: "asset_upload_20260524000000_abc_1",
              name: "memory.png",
              mimeType: "image/png",
              size: 4,
              path: "assets/original/upload-20260524000000-abc/01-memory.png",
              exif: {
                capturedAt: "2025-04-03T15:42:10+09:00",
                gps: {
                  latitude: 35.01424,
                  longitude: 135.74827,
                },
                cameraMake: "Apple",
                cameraModel: "iPhone",
              },
            },
          ],
        },
        { codexRunner: fakeRunner }
      );

      expect(seenPayloads[0]?.attachments[0]).toMatchObject({
        assetId: "asset_upload_20260524000000_abc_1",
        path: "assets/original/upload-20260524000000-abc/01-memory.png",
      });
      expect(seenPayloads[0]?.instruction).toContain(
        "project asset attachments"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "capturedAt/gps/camera are metadata facts from the file"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "mode=project-asset | assetId=asset_upload_20260524000000_abc_1"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "source=assets/original/upload-20260524000000-abc/01-memory.png"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "capturedAt=2025-04-03T15:42:10+09:00"
      );
      expect(seenPayloads[0]?.instruction).toContain(
        "gps=35.01424,135.74827"
      );
    } finally {
      codexHome.restore();
    }
  });

  it("includes reference attachment metadata in the Codex prompt", async () => {
    const { dataDirectory, projectId, projectDirectory } =
      await createProjectFixture();
    const codexHome = useTempCodexHome(dataDirectory);
    const seenPayloads: Parameters<ChatCodexRunner>[0][] = [];
    const fakeRunner: ChatCodexRunner = async (payload) => {
      seenPayloads.push(payload);
      const sessionPath = await writeChatSessionJsonl({
        action: "updated",
        codexHome: codexHome.path,
        instruction: payload.instruction,
        reply: "已查看参考图。",
        summary: "查看参考图",
        threadId: "thread-reference-prompt",
      });

      return {
        value: {
          action: "updated",
          reply: "已查看参考图。",
          summary: "查看参考图",
        },
        threadId: "thread-reference-prompt",
        sessionPath,
        usage: null,
        changedFiles: [],
      };
    };

    try {
      await runChatTurn(
        dataDirectory,
        {
          projectId,
          conversationId: "conv-reference-prompt",
          userRequest: "帮我看这张反馈截图",
          context: {
            projectId,
            projectTitle: "Chat Runner Test",
            projectPath: projectDirectory,
            currentTab: "Arrangement",
            selectionPaths: ["notes/arrangement.md", "project.json"],
          },
          chips: [],
          attachments: [
            {
              id: "attachment-reference",
              type: "image",
              mode: "reference",
              name: "feedback.png",
              mimeType: "image/png",
              size: 4,
              path: "assets/references/chat/upload-20260524000000-abc/01-feedback.png",
            },
          ],
        },
        { codexRunner: fakeRunner }
      );

      expect(seenPayloads[0]?.attachments[0]).toMatchObject({
        mode: "reference",
        path: "assets/references/chat/upload-20260524000000-abc/01-feedback.png",
      });
      expect(seenPayloads[0]?.attachments[0]?.assetId).toBeUndefined();
      expect(seenPayloads[0]?.instruction).toContain("reference attachments");
      expect(seenPayloads[0]?.instruction).toContain("mode=reference");
      expect(seenPayloads[0]?.instruction).toContain(
        "do not write these into project.json.assets"
      );
    } finally {
      codexHome.restore();
    }
  });

  it("rejects a second turn while the same conversation is running", async () => {
    const { dataDirectory, projectId, projectDirectory } =
      await createProjectFixture();
    const codexHome = useTempCodexHome(dataDirectory);
    let resolveFirstRun: (() => void) | undefined;
    let notifyRunnerStarted: (() => void) | undefined;
    const runnerStarted = new Promise<void>((resolve) => {
      notifyRunnerStarted = resolve;
    });
    const fakeRunner: ChatCodexRunner = async () => {
      notifyRunnerStarted?.();
      await new Promise<void>((resolve) => {
        resolveFirstRun = resolve;
      });
      const sessionPath = await writeChatSessionJsonl({
        action: "updated",
        codexHome: codexHome.path,
        instruction: "first",
        reply: "第一轮完成。",
        summary: "完成",
        threadId: "thread-single-flight",
      });

      return {
        value: {
          action: "updated",
          reply: "第一轮完成。",
          summary: "完成",
        },
        threadId: "thread-single-flight",
        sessionPath,
        usage: null,
        changedFiles: [],
      };
    };
    const payload = {
      projectId,
      conversationId: "conv-single-flight",
      userRequest: "先处理这轮",
      context: {
        projectId,
        projectTitle: "Chat Runner Test",
        projectPath: projectDirectory,
        currentTab: "Memory",
        selectionPaths: ["notes/brief.md"],
      },
      chips: [],
      attachments: [],
    };

    try {
      const firstRun = runChatTurn(dataDirectory, payload, {
        codexRunner: fakeRunner,
      });

      await runnerStarted;
      await expect(
        runChatTurn(
          dataDirectory,
          { ...payload, userRequest: "继续呢" },
          { codexRunner: fakeRunner }
        )
      ).rejects.toThrow("Codex 正在处理上一轮请求");

      resolveFirstRun?.();
      await expect(firstRun).resolves.toMatchObject({
        reply: "第一轮完成。",
      });
    } finally {
      resolveFirstRun?.();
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
