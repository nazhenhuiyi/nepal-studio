import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  appendConversationMessages,
  readConversationMessages,
  readConversationsFile,
  upsertConversation,
} from "../src/main/library/library-conversation-store";
import type { ChatMessage, ConversationSummary } from "../src/shared/types";

const now = "2026-05-17T00:00:00.000Z";

describe("library conversation store", () => {
  it("initializes missing conversation files", async () => {
    const libraryDirectory = await createLibraryFixture();

    await expect(readConversationsFile(libraryDirectory)).resolves.toEqual({
      schemaVersion: 1,
      conversations: [],
    });
    await expect(
      readFile(path.join(libraryDirectory, "runs", "conversations.json"), "utf8")
    ).resolves.toContain('"conversations": []');
  });

  it("upserts conversations and keeps newest first", async () => {
    const libraryDirectory = await createLibraryFixture();
    const older = conversation("library-older", "2026-05-17T00:00:00.000Z");
    const newer = conversation("library-newer", "2026-05-18T00:00:00.000Z");

    await upsertConversation(
      libraryDirectory,
      await readConversationsFile(libraryDirectory),
      older
    );
    const conversations = await upsertConversation(
      libraryDirectory,
      await readConversationsFile(libraryDirectory),
      newer
    );

    expect(conversations.map((entry) => entry.id)).toEqual([
      "library-newer",
      "library-older",
    ]);
  });

  it("appends and reads conversation messages", async () => {
    const libraryDirectory = await createLibraryFixture();

    await appendConversationMessages(libraryDirectory, "library-messages", [
      message("user", "第一条"),
    ]);
    await appendConversationMessages(libraryDirectory, "library-messages", [
      message("assistant", "第二条"),
    ]);

    await expect(
      readConversationMessages(libraryDirectory, "library-messages")
    ).resolves.toMatchObject([
      { role: "user", content: "第一条" },
      { role: "assistant", content: "第二条" },
    ]);
  });

  it("normalizes malformed persisted conversations", async () => {
    const libraryDirectory = await createLibraryFixture();
    const runsDirectory = path.join(libraryDirectory, "runs");

    await mkdir(runsDirectory, { recursive: true });
    await writeFile(
      path.join(runsDirectory, "conversations.json"),
      `${JSON.stringify(
        {
          schemaVersion: 1,
          conversations: [
            null,
            {
              id: "library-valid",
              createdAt: now,
              title: "",
              status: "invalid",
              context: { selectionPaths: ["ignored"] },
              runIds: ["bad", "20260517000000-good_run"],
            },
          ],
        },
        null,
        2
      )}\n`,
      "utf8"
    );

    await expect(readConversationsFile(libraryDirectory)).resolves.toEqual({
      schemaVersion: 1,
      conversations: [
        {
          id: "library-valid",
          title: "未命名素材对话",
          createdAt: now,
          updatedAt: now,
          status: "active",
          runIds: ["20260517000000-good_run"],
          context: { selectionPaths: ["library/library.json"], chips: [] },
        },
      ],
    });
  });
});

async function createLibraryFixture() {
  const dataDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-library-store-"));
  return path.join(dataDirectory, "library");
}

function conversation(id: string, updatedAt: string): ConversationSummary {
  return {
    id,
    title: id,
    createdAt: now,
    updatedAt,
    status: "active",
    runIds: [],
    context: { selectionPaths: ["library/library.json"], chips: [] },
  };
}

function message(role: ChatMessage["role"], content: string): ChatMessage {
  return {
    id: `${role}-${Date.now()}`,
    role,
    content,
    createdAt: now,
    conversationId: "library-messages",
  };
}
