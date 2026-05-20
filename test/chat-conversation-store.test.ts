import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  appendConversationMessages,
  readConversationMessages,
  readConversationsFile,
  upsertConversation,
} from "../src/main/chat/chat-conversation-store";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import type { ChatMessage, ConversationSummary } from "../src/shared/types";

const now = "2026-05-17T00:00:00.000Z";

describe("chat conversation store", () => {
  it("initializes missing conversation files", async () => {
    const { projectDirectory } = await createProjectFixture();

    await expect(readConversationsFile(projectDirectory)).resolves.toEqual({
      schemaVersion: 1,
      conversations: [],
    });
    await expect(
      readFile(path.join(projectDirectory, "runs", "conversations.json"), "utf8")
    ).resolves.toContain('"conversations": []');
  });

  it("upserts conversations and keeps newest first", async () => {
    const { projectDirectory } = await createProjectFixture();
    const older = conversation("conv-older", "2026-05-17T00:00:00.000Z");
    const newer = conversation("conv-newer", "2026-05-18T00:00:00.000Z");

    await upsertConversation(projectDirectory, await readConversationsFile(projectDirectory), older);
    const conversations = await upsertConversation(
      projectDirectory,
      await readConversationsFile(projectDirectory),
      newer
    );

    expect(conversations.map((entry) => entry.id)).toEqual([
      "conv-newer",
      "conv-older",
    ]);
  });

  it("appends and reads conversation messages", async () => {
    const { projectDirectory } = await createProjectFixture();

    await appendConversationMessages(projectDirectory, "conv-messages", [
      message("user", "第一条"),
    ]);
    await appendConversationMessages(projectDirectory, "conv-messages", [
      message("assistant", "第二条"),
    ]);

    await expect(
      readConversationMessages(projectDirectory, "conv-messages")
    ).resolves.toMatchObject([
      { role: "user", content: "第一条" },
      { role: "assistant", content: "第二条" },
    ]);
  });

  it("normalizes malformed persisted conversations", async () => {
    const { projectDirectory } = await createProjectFixture();

    await writeFile(
      path.join(projectDirectory, "runs", "conversations.json"),
      `${JSON.stringify(
        {
          schemaVersion: 1,
          conversations: [
            null,
            {
              id: "conv-valid",
              createdAt: now,
              title: "",
              status: "invalid",
              context: {
                tab: "Unknown",
                selectionPaths: ["a", 1],
                chips: [{ id: "chip-1", label: "Intent", type: "intent" }],
              },
              runIds: ["bad", "20260517000000-good_run"],
            },
          ],
        },
        null,
        2
      )}\n`,
      "utf8"
    );

    await expect(readConversationsFile(projectDirectory)).resolves.toEqual({
      schemaVersion: 1,
      conversations: [
        {
          id: "conv-valid",
          title: "未命名对话",
          createdAt: now,
          updatedAt: now,
          status: "active",
          runIds: ["20260517000000-good_run"],
          context: {
            tab: "Memory",
            selectionPaths: ["a"],
            chips: [
              {
                id: "chip-1",
                label: "Intent",
                type: "intent",
                removable: true,
              },
            ],
          },
        },
      ],
    });
  });
});

async function createProjectFixture() {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-chat-store-"));
  const projectId = "chat-store-test";
  const projectDirectory = path.join(dataDirectory, "projects", projectId);

  await ensureProjectScaffold(projectDirectory, "Chat Store Test", projectId);

  return { projectDirectory };
}

function conversation(id: string, updatedAt: string): ConversationSummary {
  return {
    id,
    title: id,
    createdAt: now,
    updatedAt,
    status: "active",
    runIds: [],
    context: { tab: "Memory", selectionPaths: [], chips: [] },
  };
}

function message(role: ChatMessage["role"], content: string): ChatMessage {
  return {
    id: `${role}-${Date.now()}`,
    role,
    content,
    createdAt: now,
    conversationId: "conv-messages",
  };
}
