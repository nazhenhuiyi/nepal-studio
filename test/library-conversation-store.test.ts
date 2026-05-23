import { mkdir, mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createConversationStore,
  fixedConversationContext,
} from "../src/main/conversation/conversation-store";
import type { ConversationSummary } from "../src/shared/types";

const now = "2026-05-17T00:00:00.000Z";
const {
  readConversationsFile,
  upsertConversation,
} = createConversationStore({
  missingConversationMessage: "找不到这个素材库对话。",
  normalizeContext: fixedConversationContext({
    selectionPaths: ["library/library.json"],
    chips: [],
  }),
});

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
    await expect(
      stat(path.join(libraryDirectory, "runs", "messages"))
    ).rejects.toMatchObject({ code: "ENOENT" });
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

  it("rejects malformed persisted conversations", async () => {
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

    await expect(readConversationsFile(libraryDirectory)).rejects.toThrow(
      "Conversation summary is invalid"
    );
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
