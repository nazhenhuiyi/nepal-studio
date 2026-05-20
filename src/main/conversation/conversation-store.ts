import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isRecord } from "@shared/data/record";
import type {
  ChatMessage,
  ContextChipSummary,
  ConversationContext,
  ConversationSummary,
  ConversationsFile,
} from "@shared/types";

export const CONVERSATIONS_SCHEMA_VERSION = 1;

type MessagesFile = {
  schemaVersion: 1;
  messages: ChatMessage[];
};

type ConversationStoreOptions = {
  missingConversationMessage: string;
  normalizeContext: (value: unknown) => ConversationContext;
};

export function createConversationStore(options: ConversationStoreOptions) {
  return {
    appendConversationMessages(
      rootDirectory: string,
      conversationId: string,
      nextMessages: ChatMessage[]
    ) {
      return appendConversationMessages(
        rootDirectory,
        conversationId,
        nextMessages
      );
    },
    findConversation(rootDirectory: string, conversationId: unknown) {
      return findConversation(rootDirectory, conversationId, options);
    },
    getConversationsFilePath,
    getMessagesDirectory,
    normalizeConversationId,
    readConversationMessages,
    readConversationsFile(rootDirectory: string) {
      return readConversationsFile(rootDirectory, options);
    },
    sortConversations,
    upsertConversation(
      rootDirectory: string,
      conversationsFile: ConversationsFile,
      conversation: ConversationSummary
    ) {
      return upsertConversation(rootDirectory, conversationsFile, conversation);
    },
    writeConversationsFile,
    writeMessagesFile,
  };
}

export function normalizeWorkspaceConversationContext(
  value: unknown
): ConversationContext {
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

export function fixedConversationContext(
  context: ConversationContext
): () => ConversationContext {
  return () => ({
    ...(context.tab ? { tab: context.tab } : {}),
    ...(context.pageId ? { pageId: context.pageId } : {}),
    selectionPaths: context.selectionPaths ?? [],
    chips: context.chips ?? [],
  });
}

async function readConversationsFile(
  rootDirectory: string,
  options: ConversationStoreOptions
): Promise<ConversationsFile> {
  const filePath = getConversationsFilePath(rootDirectory);
  const content = await readFile(filePath, "utf8").catch(async (error: unknown) => {
    if (!isNodeError(error) || error.code !== "ENOENT") {
      throw error;
    }

    const emptyFile = {
      schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
      conversations: [],
    } satisfies ConversationsFile;

    await writeJsonFile(filePath, emptyFile);
    return JSON.stringify(emptyFile);
  });

  return parseConversationsFile(JSON.parse(content), options);
}

async function writeConversationsFile(
  rootDirectory: string,
  conversationsFile: ConversationsFile
) {
  await writeJsonFile(getConversationsFilePath(rootDirectory), {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations: sortConversations(conversationsFile.conversations),
  } satisfies ConversationsFile);
}

async function upsertConversation(
  rootDirectory: string,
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

  await writeConversationsFile(rootDirectory, {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations,
  });

  return sortConversations(conversations);
}

async function findConversation(
  rootDirectory: string,
  conversationId: unknown,
  options: ConversationStoreOptions
) {
  const normalizedConversationId = normalizeConversationId(conversationId);
  const conversationsFile = await readConversationsFile(rootDirectory, options);
  const conversation = conversationsFile.conversations.find(
    (candidate) => candidate.id === normalizedConversationId
  );

  if (!conversation) {
    throw new Error(options.missingConversationMessage);
  }

  return conversation;
}

async function appendConversationMessages(
  rootDirectory: string,
  conversationId: string,
  nextMessages: ChatMessage[]
) {
  const currentMessages = await readConversationMessages(
    rootDirectory,
    conversationId
  );

  await writeMessagesFile(rootDirectory, conversationId, [
    ...currentMessages,
    ...nextMessages,
  ]);
}

async function readConversationMessages(
  rootDirectory: string,
  conversationId: string
) {
  const content = await readFile(
    getMessagesFilePath(rootDirectory, conversationId),
    "utf8"
  ).catch((error: unknown) => {
    if (isNodeError(error) && error.code === "ENOENT") {
      return "";
    }

    throw error;
  });

  if (!content.trim()) {
    return [];
  }

  const parsed = JSON.parse(content) as MessagesFile;
  return Array.isArray(parsed.messages) ? parsed.messages : [];
}

async function writeMessagesFile(
  rootDirectory: string,
  conversationId: string,
  messages: ChatMessage[]
) {
  await writeJsonFile(getMessagesFilePath(rootDirectory, conversationId), {
    schemaVersion: 1,
    messages,
  } satisfies MessagesFile);
}

export function sortConversations(conversations: ConversationSummary[]) {
  return [...conversations].sort(
    (left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt)
  );
}

function getRunsDirectory(rootDirectory: string) {
  return path.join(rootDirectory, "runs");
}

function getConversationsFilePath(rootDirectory: string) {
  return path.join(getRunsDirectory(rootDirectory), "conversations.json");
}

function getMessagesDirectory(rootDirectory: string) {
  return path.join(getRunsDirectory(rootDirectory), "messages");
}

function getMessagesFilePath(rootDirectory: string, conversationId: string) {
  return path.join(
    getMessagesDirectory(rootDirectory),
    `${normalizeConversationId(conversationId)}.json`
  );
}

function parseConversationsFile(
  value: unknown,
  options: ConversationStoreOptions
): ConversationsFile {
  if (!isRecord(value) || !Array.isArray(value.conversations)) {
    throw new TypeError("Conversations file is invalid.");
  }

  return {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations: value.conversations.map((conversation) =>
      parseConversationSummary(conversation, options)
    ),
  };
}

function parseConversationSummary(
  value: unknown,
  options: ConversationStoreOptions
): ConversationSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.title !== "string" ||
    !value.title.trim() ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string" ||
    !isConversationStatus(value.status)
  ) {
    throw new TypeError("Conversation summary is invalid.");
  }

  return {
    id: normalizeConversationId(value.id),
    title: value.title.trim().slice(0, 80),
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
    status: value.status,
    ...(typeof value.codexThreadId === "string" && value.codexThreadId.trim()
      ? { codexThreadId: value.codexThreadId.trim() }
      : {}),
    ...(typeof value.codexSessionPath === "string" &&
    value.codexSessionPath.trim()
      ? { codexSessionPath: value.codexSessionPath.trim() }
      : {}),
    runIds: parseRunIds(value.runIds),
    ...(typeof value.lastUserRequest === "string" &&
    value.lastUserRequest.trim()
      ? { lastUserRequest: value.lastUserRequest.trim().slice(0, 500) }
      : {}),
    context: options.normalizeContext(value.context),
  };
}

function parseRunIds(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((entry) => {
    if (typeof entry !== "string" || !isRunId(entry)) {
      throw new TypeError("Conversation run id is invalid.");
    }

    return entry;
  });
}

function normalizeContextChips(value: unknown): ContextChipSummary[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((chip): ContextChipSummary | null => {
      if (
        !isRecord(chip) ||
        typeof chip.id !== "string" ||
        typeof chip.label !== "string"
      ) {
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

function isConversationStatus(
  value: unknown
): value is ConversationSummary["status"] {
  return (
    value === "empty" ||
    value === "active" ||
    value === "completed" ||
    value === "archived"
  );
}

function isContextChipType(
  value: unknown
): value is ContextChipSummary["type"] {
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

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
