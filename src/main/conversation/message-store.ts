import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { isRecord } from "@shared/data/record";
import type {
  ChangedFileSummary,
  ChatImageAttachment,
  ChatMessage,
  ChatMessageContextTag,
} from "@shared/types";

type MessagesFile = {
  schemaVersion: 1;
  messages: ChatMessage[];
};

export async function readConversationMessages(
  rootDirectory: string,
  conversationId: string
) {
  const filePath = getConversationMessagesPath(rootDirectory, conversationId);
  const content = await readFile(filePath, "utf8").catch((error: unknown) => {
    if (isNodeError(error) && error.code === "ENOENT") {
      return "";
    }

    throw error;
  });

  if (!content.trim()) {
    return [];
  }

  return parseMessagesFile(JSON.parse(content), conversationId).messages;
}

export async function writeConversationMessages(
  rootDirectory: string,
  conversationId: string,
  messages: ChatMessage[]
) {
  const filePath = getConversationMessagesPath(rootDirectory, conversationId);

  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(
    filePath,
    `${JSON.stringify(
      {
        schemaVersion: 1,
        messages: messages.map((message) =>
          normalizeMessageForWrite(message, conversationId)
        ),
      } satisfies MessagesFile,
      null,
      2
    )}\n`,
    "utf8"
  );
}

export async function appendConversationMessage(
  rootDirectory: string,
  message: ChatMessage
) {
  const messages = await readConversationMessages(
    rootDirectory,
    message.conversationId
  );

  if (messages.some((currentMessage) => currentMessage.id === message.id)) {
    return messages;
  }

  const nextMessages = [...messages, message];

  await writeConversationMessages(
    rootDirectory,
    message.conversationId,
    nextMessages
  );

  return nextMessages;
}

export function withLocalAttachmentUrls(
  rootDirectory: string,
  messages: ChatMessage[]
) {
  return messages.map((message) => ({
    ...message,
    ...(message.attachments?.length
      ? {
          attachments: message.attachments.map((attachment) =>
            withLocalAttachmentUrl(rootDirectory, attachment)
          ),
        }
      : {}),
  }));
}

function getConversationMessagesPath(rootDirectory: string, conversationId: string) {
  if (!/^[a-zA-Z0-9_-]{1,160}$/.test(conversationId)) {
    throw new TypeError("Conversation id is invalid.");
  }

  return path.join(rootDirectory, "runs", "messages", `${conversationId}.json`);
}

function parseMessagesFile(value: unknown, conversationId: string): MessagesFile {
  if (!isRecord(value) || !Array.isArray(value.messages)) {
    throw new TypeError("Conversation messages file is invalid.");
  }

  return {
    schemaVersion: 1,
    messages: value.messages.map((message) =>
      normalizeMessageForWrite(message, conversationId)
    ),
  };
}

function normalizeMessageForWrite(
  value: unknown,
  conversationId: string
): ChatMessage {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    !isChatMessageRole(value.role) ||
    typeof value.content !== "string" ||
    typeof value.createdAt !== "string"
  ) {
    throw new TypeError("Conversation message is invalid.");
  }

  return {
    id: value.id.trim().slice(0, 180),
    role: value.role,
    content: value.content.trim(),
    createdAt: value.createdAt,
    conversationId,
    ...(Array.isArray(value.attachments)
      ? { attachments: value.attachments.map(normalizeAttachment) }
      : {}),
    ...(Array.isArray(value.contextTags)
      ? { contextTags: value.contextTags.map(normalizeContextTag) }
      : {}),
    ...(typeof value.turnId === "string" && value.turnId.trim()
      ? { turnId: value.turnId.trim() }
      : {}),
    ...(Array.isArray(value.changedFiles)
      ? { changedFiles: value.changedFiles.map(normalizeChangedFile) }
      : {}),
  };
}

function normalizeAttachment(value: unknown): ChatImageAttachment {
  if (
    !isRecord(value) ||
    value.type !== "image" ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.mimeType !== "string" ||
    typeof value.path !== "string"
  ) {
    throw new TypeError("Conversation image attachment is invalid.");
  }

  return {
    id: value.id.trim().slice(0, 180),
    type: "image",
    ...(value.mode === "reference" || value.mode === "project-asset"
      ? { mode: value.mode }
      : {}),
    ...(typeof value.assetId === "string" && value.assetId.trim()
      ? { assetId: value.assetId.trim().slice(0, 180) }
      : {}),
    name: value.name.trim().slice(0, 180),
    mimeType: value.mimeType.trim().slice(0, 120),
    size:
      typeof value.size === "number" && Number.isFinite(value.size)
        ? Math.max(0, Math.round(value.size))
        : 0,
    path: value.path.trim(),
    ...(isRecord(value.exif) ? { exif: value.exif as ChatImageAttachment["exif"] } : {}),
  };
}

function normalizeContextTag(value: unknown): ChatMessageContextTag {
  if (
    !isRecord(value) ||
    value.type !== "environment_context" ||
    typeof value.label !== "string" ||
    typeof value.content !== "string"
  ) {
    throw new TypeError("Conversation context tag is invalid.");
  }

  return {
    type: "environment_context",
    label: value.label.trim().slice(0, 120),
    content: value.content.trim().slice(0, 2_000),
  };
}

function normalizeChangedFile(value: unknown): ChangedFileSummary {
  if (
    !isRecord(value) ||
    typeof value.path !== "string" ||
    !isChangedFileKind(value.kind) ||
    !isChangedFileSource(value.source)
  ) {
    throw new TypeError("Conversation changed file is invalid.");
  }

  return {
    path: value.path.trim(),
    kind: value.kind,
    source: value.source,
  };
}

function withLocalAttachmentUrl(
  rootDirectory: string,
  attachment: ChatImageAttachment
): ChatImageAttachment {
  if (/^(data:|https?:|nepal-local:)/u.test(attachment.path)) {
    return { ...attachment, url: attachment.path };
  }

  const absolutePath = path.resolve(rootDirectory, ...attachment.path.split("/"));

  if (!isPathInsideDirectory(absolutePath, rootDirectory)) {
    return attachment;
  }

  return {
    ...attachment,
    url: localFileUrl(absolutePath, "sdr"),
  };
}

function localFileUrl(filePath: string, variant?: "sdr") {
  const params = new URLSearchParams({ path: filePath });

  if (variant) {
    params.set("variant", variant);
  }

  return `nepal-local://asset?${params.toString()}`;
}

function isChatMessageRole(value: unknown): value is ChatMessage["role"] {
  return value === "user" || value === "assistant";
}

function isChangedFileKind(value: unknown): value is ChangedFileSummary["kind"] {
  return value === "add" || value === "delete" || value === "update";
}

function isChangedFileSource(
  value: unknown
): value is ChangedFileSummary["source"] {
  return value === "codex_event" || value === "filesystem_diff" || value === "both";
}

function isPathInsideDirectory(filePath: string, directory: string) {
  const resolvedFilePath = path.resolve(filePath);
  const resolvedDirectory = path.resolve(directory);
  const relativePath = path.relative(resolvedDirectory, resolvedFilePath);

  return Boolean(relativePath) && !relativePath.startsWith("..") && !path.isAbsolute(relativePath);
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
