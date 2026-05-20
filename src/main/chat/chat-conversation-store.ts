import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  ChatMessage,
  ContextChipSummary,
  ConversationContext,
  ConversationSummary,
  ConversationsFile,
} from "@shared/types";

const CONVERSATIONS_SCHEMA_VERSION = 1;

type MessagesFile = {
  schemaVersion: 1;
  messages: ChatMessage[];
};

export async function readConversationsFile(
  projectDirectory: string
): Promise<ConversationsFile> {
  const filePath = getConversationsFilePath(projectDirectory);
  const content = await readFile(filePath, "utf8").catch(async () => {
    const emptyFile = {
      schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
      conversations: [],
    } satisfies ConversationsFile;

    await writeJsonFile(filePath, emptyFile);
    return JSON.stringify(emptyFile);
  });

  return normalizeConversationsFile(JSON.parse(content));
}

export async function writeConversationsFile(
  projectDirectory: string,
  conversationsFile: ConversationsFile
) {
  await writeJsonFile(getConversationsFilePath(projectDirectory), {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations: sortConversations(conversationsFile.conversations),
  } satisfies ConversationsFile);
}

export async function upsertConversation(
  projectDirectory: string,
  conversationsFile: ConversationsFile,
  conversation: ConversationSummary
) {
  const conversations = conversationsFile.conversations.some(
    (candidate) => candidate.id === conversation.id
  )
    ? conversationsFile.conversations.map((candidate) =>
        candidate.id === conversation.id ? conversation : candidate
      )
    : [...conversationsFile.conversations, conversation];

  await writeConversationsFile(projectDirectory, {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations,
  });

  return sortConversations(conversations);
}

export async function findConversation(
  projectDirectory: string,
  conversationId: unknown
) {
  const normalizedConversationId = normalizeConversationId(conversationId);
  const conversationsFile = await readConversationsFile(projectDirectory);
  const conversation = conversationsFile.conversations.find(
    (candidate) => candidate.id === normalizedConversationId
  );

  if (!conversation) {
    throw new Error("找不到这个对话。");
  }

  return conversation;
}

export async function appendConversationMessages(
  projectDirectory: string,
  conversationId: string,
  nextMessages: ChatMessage[]
) {
  const currentMessages = await readConversationMessages(
    projectDirectory,
    conversationId
  );
  await writeMessagesFile(projectDirectory, conversationId, [
    ...currentMessages,
    ...nextMessages,
  ]);
}

export async function readConversationMessages(
  projectDirectory: string,
  conversationId: string
) {
  const filePath = getMessagesFilePath(projectDirectory, conversationId);
  const content = await readFile(filePath, "utf8").catch(() => "");

  if (!content.trim()) {
    return [];
  }

  const parsed = JSON.parse(content) as MessagesFile;
  return Array.isArray(parsed.messages) ? parsed.messages : [];
}

export async function writeMessagesFile(
  projectDirectory: string,
  conversationId: string,
  messages: ChatMessage[]
) {
  await writeJsonFile(getMessagesFilePath(projectDirectory, conversationId), {
    schemaVersion: 1,
    messages,
  } satisfies MessagesFile);
}

export function sortConversations(conversations: ConversationSummary[]) {
  return [...conversations].sort(
    (left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt)
  );
}

function getRunsDirectory(projectDirectory: string) {
  return path.join(projectDirectory, "runs");
}

function getConversationsFilePath(projectDirectory: string) {
  return path.join(getRunsDirectory(projectDirectory), "conversations.json");
}

function getMessagesFilePath(projectDirectory: string, conversationId: string) {
  return path.join(
    getRunsDirectory(projectDirectory),
    "messages",
    `${normalizeConversationId(conversationId)}.json`
  );
}

function normalizeConversationsFile(value: unknown): ConversationsFile {
  if (!isRecord(value) || !Array.isArray(value.conversations)) {
    return {
      schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
      conversations: [],
    };
  }

  return {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations: value.conversations
      .map(normalizeConversationSummary)
      .filter((conversation): conversation is ConversationSummary => conversation !== null),
  };
}

function normalizeConversationSummary(value: unknown): ConversationSummary | null {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.createdAt !== "string") {
    return null;
  }

  return {
    id: normalizeConversationId(value.id),
    title:
      typeof value.title === "string" && value.title.trim()
        ? value.title.trim().slice(0, 80)
        : "未命名对话",
    createdAt: value.createdAt,
    updatedAt: typeof value.updatedAt === "string" ? value.updatedAt : value.createdAt,
    status: isConversationStatus(value.status) ? value.status : "active",
    ...(typeof value.codexThreadId === "string" && value.codexThreadId.trim()
      ? { codexThreadId: value.codexThreadId.trim() }
      : {}),
    ...(typeof value.codexSessionPath === "string" && value.codexSessionPath.trim()
      ? { codexSessionPath: value.codexSessionPath.trim() }
      : {}),
    runIds: Array.isArray(value.runIds)
      ? value.runIds
          .filter((entry): entry is string => typeof entry === "string" && isRunId(entry))
          .slice(0, 100)
      : [],
    ...(typeof value.lastUserRequest === "string" && value.lastUserRequest.trim()
      ? { lastUserRequest: value.lastUserRequest.trim().slice(0, 500) }
      : {}),
    context: normalizeConversationContext(value.context),
  };
}

function normalizeConversationContext(value: unknown): ConversationContext {
  if (!isRecord(value)) {
    return { tab: "Memory", selectionPaths: [], chips: [] };
  }

  return {
    tab: normalizeWorkspaceTab(value.tab),
    ...(typeof value.pageId === "string" && value.pageId.trim()
      ? { pageId: value.pageId.trim().slice(0, 120) }
      : {}),
    selectionPaths: Array.isArray(value.selectionPaths)
      ? value.selectionPaths
          .filter((entry): entry is string => typeof entry === "string")
          .slice(0, 12)
      : [],
    chips: normalizeContextChips(value.chips),
  };
}

function normalizeContextChips(value: unknown): ContextChipSummary[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((chip): ContextChipSummary | null => {
      if (!isRecord(chip) || typeof chip.id !== "string" || typeof chip.label !== "string") {
        return null;
      }

      const type = isContextChipType(chip.type) ? chip.type : "constraint";

      return {
        id: chip.id.trim().slice(0, 120),
        type,
        label: chip.label.trim().slice(0, 120),
        ...(typeof chip.value === "string" && chip.value.trim()
          ? { value: chip.value.trim().slice(0, 500) }
          : {}),
        ...(typeof chip.sourcePath === "string" && chip.sourcePath.trim()
          ? { sourcePath: chip.sourcePath.trim().slice(0, 500) }
          : {}),
        removable: chip.removable !== false,
      };
    })
    .filter((chip): chip is ContextChipSummary => Boolean(chip?.id && chip.label))
    .slice(0, 16);
}

function normalizeWorkspaceTab(value: unknown): ConversationContext["tab"] {
  return value === "Memory" ||
    value === "Assets" ||
    value === "Arrangement"
    ? value
    : "Memory";
}

function normalizeConversationId(value: unknown) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,160}$/.test(value)) {
    throw new TypeError("Conversation id is invalid.");
  }

  return value;
}

function isRunId(value: string) {
  return /^\d{14}-[a-zA-Z0-9_-]{8,40}$/.test(value);
}

function isConversationStatus(value: unknown): value is ConversationSummary["status"] {
  return (
    value === "empty" ||
    value === "active" ||
    value === "completed" ||
    value === "archived"
  );
}

function isContextChipType(value: unknown): value is ContextChipSummary["type"] {
  return (
    value === "intent" ||
    value === "scope" ||
    value === "file" ||
    value === "constraint" ||
    value === "boundary" ||
    value === "reference" ||
    value === "selection"
  );
}

async function writeJsonFile(filePath: string, value: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
