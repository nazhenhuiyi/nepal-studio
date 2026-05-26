import { mkdir, mkdtemp, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createConversationStore,
  normalizeWorkspaceConversationContext,
} from "../src/main/conversation/conversation-store";
import { ensureProjectScaffold } from "../src/main/project/project-paths";
import type { ConversationSummary } from "../src/shared/types";

const now = "2026-05-17T00:00:00.000Z";
const {
  readConversationsFile,
  upsertConversation,
} = createConversationStore({
  missingConversationMessage: "找不到这个对话。",
  normalizeContext: normalizeWorkspaceConversationContext,
});

describe("chat conversation store", () => {
  it("defaults missing conversation context to the material intake tab", () => {
    expect(normalizeWorkspaceConversationContext(null)).toEqual({
      tab: "Assets",
      selectionPaths: [],
      chips: [],
    });
    expect(normalizeWorkspaceConversationContext({ tab: "Unknown" }).tab).toBe(
      "Assets"
    );
  });

  it("initializes missing conversation files", async () => {
    const { projectDirectory } = await createProjectFixture();

    await expect(readConversationsFile(projectDirectory)).resolves.toEqual({
      schemaVersion: 1,
      conversations: [],
    });
    await expect(
      readFile(path.join(projectDirectory, "runs", "conversations.json"), "utf8")
    ).resolves.toContain('"conversations": []');
    await expect(
      stat(path.join(projectDirectory, "runs", "messages"))
    ).rejects.toMatchObject({ code: "ENOENT" });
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

  it("rejects malformed persisted conversations", async () => {
    const { projectDirectory } = await createProjectFixture();
    const runsDirectory = path.join(projectDirectory, "runs");

    await mkdir(runsDirectory, { recursive: true });
    await writeFile(
      path.join(runsDirectory, "conversations.json"),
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
            },
          ],
        },
        null,
        2
      )}\n`,
      "utf8"
    );

    await expect(readConversationsFile(projectDirectory)).rejects.toThrow(
      "Conversation summary is invalid"
    );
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
    context: { tab: "Memory", selectionPaths: [], chips: [] },
  };
}
