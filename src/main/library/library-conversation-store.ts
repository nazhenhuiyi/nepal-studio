import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isRecord } from "@shared/data/record";
import type {
  ChatMessage,
  ConversationSummary,
  ConversationsFile,
} from "@shared/types";

export const LIBRARY_CONVERSATIONS_SCHEMA_VERSION = 1;

type MessagesFile = {
  schemaVersion: 1;
  messages: ChatMessage[];
};

export function getLibraryMessagesDirectory(libraryDirectory: string) {
  return path.join(getLibraryRunsDirectory(libraryDirectory), "messages");
}

export function getLibraryConversationsFilePath(libraryDirectory: string) {
  return path.join(getLibraryRunsDirectory(libraryDirectory), "conversations.json");
}

export async function readConversationsFile(
  libraryDirectory: string
): Promise<ConversationsFile> {
  const filePath = getLibraryConversationsFilePath(libraryDirectory);
  const content = await readFile(filePath, "utf8").catch(async () => {
    const emptyFile = {
      schemaVersion: LIBRARY_CONVERSATIONS_SCHEMA_VERSION,
      conversations: [],
    } satisfies ConversationsFile;

    await writeJsonFile(filePath, emptyFile);
    return JSON.stringify(emptyFile);
  });

  return normalizeConversationsFile(JSON.parse(content));
}

export async function writeConversationsFile(
  libraryDirectory: string,
  conversationsFile: ConversationsFile
) {
  await writeJsonFile(getLibraryConversationsFilePath(libraryDirectory), {
    schemaVersion: LIBRARY_CONVERSATIONS_SCHEMA_VERSION,
    conversations: sortConversations(conversationsFile.conversations),
  } satisfies ConversationsFile);
}

export async function upsertConversation(
  libraryDirectory: string,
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

  await writeConversationsFile(libraryDirectory, {
    schemaVersion: LIBRARY_CONVERSATIONS_SCHEMA_VERSION,
    conversations,
  });

  return sortConversations(conversations);
}

export async function findConversation(
  libraryDirectory: string,
  conversationId: unknown
) {
  const normalizedConversationId = normalizeConversationId(conversationId);
  const conversationsFile = await readConversationsFile(libraryDirectory);
  const conversation = conversationsFile.conversations.find(
    (candidate) => candidate.id === normalizedConversationId
  );

  if (!conversation) {
    throw new Error("找不到这个素材库对话。");
  }

  return conversation;
}

export async function appendConversationMessages(
  libraryDirectory: string,
  conversationId: string,
  nextMessages: ChatMessage[]
) {
  const currentMessages = await readConversationMessages(
    libraryDirectory,
    conversationId
  );

  await writeMessagesFile(libraryDirectory, conversationId, [
    ...currentMessages,
    ...nextMessages,
  ]);
}

export async function readConversationMessages(
  libraryDirectory: string,
  conversationId: string
) {
  const content = await readFile(
    getMessagesFilePath(libraryDirectory, conversationId),
    "utf8"
  ).catch(() => "");

  if (!content.trim()) {
    return [];
  }

  const parsed = JSON.parse(content) as MessagesFile;
  return Array.isArray(parsed.messages) ? parsed.messages : [];
}

export async function writeMessagesFile(
  libraryDirectory: string,
  conversationId: string,
  messages: ChatMessage[]
) {
  await writeJsonFile(getMessagesFilePath(libraryDirectory, conversationId), {
    schemaVersion: 1,
    messages,
  } satisfies MessagesFile);
}

export function sortConversations(conversations: ConversationSummary[]) {
  return [...conversations].sort(
    (left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt)
  );
}

export function normalizeConversationId(value: unknown) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,160}$/.test(value)) {
    throw new TypeError("Conversation id is invalid.");
  }

  return value;
}

function getLibraryRunsDirectory(libraryDirectory: string) {
  return path.join(libraryDirectory, "runs");
}

function getMessagesFilePath(libraryDirectory: string, conversationId: string) {
  return path.join(
    getLibraryMessagesDirectory(libraryDirectory),
    `${normalizeConversationId(conversationId)}.json`
  );
}

function normalizeConversationsFile(value: unknown): ConversationsFile {
  if (!isRecord(value) || !Array.isArray(value.conversations)) {
    return {
      schemaVersion: LIBRARY_CONVERSATIONS_SCHEMA_VERSION,
      conversations: [],
    };
  }

  return {
    schemaVersion: LIBRARY_CONVERSATIONS_SCHEMA_VERSION,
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
        : "未命名素材对话",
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
    context: { selectionPaths: ["library/library.json"], chips: [] },
  };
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

async function writeJsonFile(filePath: string, value: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}
