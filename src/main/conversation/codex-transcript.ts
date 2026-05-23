import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { isRecord } from "@shared/data/record";
import type {
  ChangedFileSummary,
  ChatImageAttachment,
  ChatMessage,
  ConversationSummary,
} from "@shared/types";
import { normalizeRelativePath } from "../common/normalization";
import { getCodexSessionsDirectory } from "../codex/codex-runner";
import { assertInsideDirectory } from "../project/project-paths";

type TranscriptMessageOptions = {
  attachmentPathPrefix?: string;
  runIds?: string[];
};

type PendingTurn = {
  user?: ChatMessage;
  changedFiles: ChangedFileSummary[];
};

const IMAGE_MIME_TYPES = new Map([
  [".gif", "image/gif"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
]);

export async function readCodexTranscriptMessages(
  rootDirectory: string,
  conversation: ConversationSummary,
  options: TranscriptMessageOptions = {}
): Promise<ChatMessage[]> {
  const sessionPath = await resolveReadableCodexSessionPath(conversation);

  if (!sessionPath) {
    return [];
  }

  const content = await readFile(sessionPath, "utf8");

  if (!content.trim()) {
    return [];
  }

  return parseCodexTranscriptJsonl(content, {
    ...options,
    conversationId: conversation.id,
    rootDirectory,
  });
}

export function parseCodexTranscriptJsonl(
  content: string,
  options: TranscriptMessageOptions & {
    conversationId: string;
    rootDirectory: string;
  }
): ChatMessage[] {
  const messages: ChatMessage[] = [];
  const pendingTurn: PendingTurn = { changedFiles: [] };
  let turnIndex = 0;

  for (const line of content.split(/\r?\n/u)) {
    if (!line.trim()) {
      continue;
    }

    const entry = JSON.parse(line) as unknown;

    if (!isRecord(entry)) {
      continue;
    }

    const timestamp = requireTimestamp(entry.timestamp);
    const payload = entry.payload;

    if (!isRecord(payload)) {
      continue;
    }

    if (entry.type === "event_msg" && payload.type === "user_message") {
      if (pendingTurn.user) {
        messages.push(pendingTurn.user);
        pendingTurn.user = undefined;
        pendingTurn.changedFiles = [];
        turnIndex += 1;
      }

      const runId = requireRunId(options.runIds, turnIndex);
      pendingTurn.user = {
        id: `${runId}-user`,
        role: "user",
        content: extractUserRequest(payload.message),
        createdAt: timestamp,
        conversationId: options.conversationId,
        runId,
        ...attachmentsFromPayload(payload, options),
      };
    } else if (entry.type === "event_msg" && payload.type === "agent_message") {
      if (payload.phase !== "final_answer") {
        continue;
      }

      const runId = requireRunId(options.runIds, turnIndex);

      if (pendingTurn.user) {
        messages.push(pendingTurn.user);
      }

      messages.push({
        id: `${runId}-assistant`,
        role: "assistant",
        content: extractAssistantReply(payload.message),
        createdAt: timestamp,
        conversationId: options.conversationId,
        runId,
        ...(pendingTurn.changedFiles.length
          ? { changedFiles: pendingTurn.changedFiles }
          : {}),
      });

      pendingTurn.user = undefined;
      pendingTurn.changedFiles = [];
      turnIndex += 1;
    } else {
      const changedFiles = extractChangedFilesFromPayload(
        payload,
        options.rootDirectory
      );

      if (changedFiles.length) {
        pendingTurn.changedFiles = mergeChangedFiles(
          pendingTurn.changedFiles,
          changedFiles
        );
      }
    }
  }

  if (pendingTurn.user) {
    messages.push(pendingTurn.user);
  }

  return messages;
}

async function resolveReadableCodexSessionPath(
  conversation: ConversationSummary
) {
  const sessionPath = conversation.codexSessionPath;

  if (!sessionPath) {
    return undefined;
  }

  try {
    assertInsideDirectory(sessionPath, getCodexSessionsDirectory());
  } catch {
    return undefined;
  }

  return access(sessionPath).then(
    () => sessionPath,
    () => undefined
  );
}

function extractUserRequest(value: unknown) {
  const message = typeof value === "string" ? value : "";
  const match = message.match(/<user_request>\s*([\s\S]*?)\s*<\/user_request>/u);

  if (!match?.[1]) {
    throw new TypeError("Codex user message is missing <user_request>.");
  }

  return match[1].trim();
}

function extractAssistantReply(value: unknown) {
  const message = typeof value === "string" ? value : "";
  const parsed = JSON.parse(message) as unknown;

  if (!isRecord(parsed) || typeof parsed.reply !== "string") {
    throw new TypeError("Codex final answer is missing reply.");
  }

  return parsed.reply.trim();
}

function requireRunId(runIds: string[] | undefined, turnIndex: number) {
  const runId = runIds?.[turnIndex];

  if (!runId) {
    throw new TypeError("Conversation summary is missing run id for transcript.");
  }

  return runId;
}

function requireTimestamp(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError("Codex transcript event is missing timestamp.");
  }

  return value;
}

function attachmentsFromPayload(
  payload: Record<string, unknown>,
  options: {
    attachmentPathPrefix?: string;
    rootDirectory: string;
  }
) {
  const localImages = Array.isArray(payload.local_images)
    ? payload.local_images
    : [];
  const attachments = localImages
    .map((entry, index) =>
      attachmentFromLocalImagePath(entry, index, options.rootDirectory)
    )
    .filter((attachment): attachment is ChatImageAttachment =>
      Boolean(attachment)
    )
    .filter((attachment) =>
      options.attachmentPathPrefix
        ? attachment.path.startsWith(options.attachmentPathPrefix)
        : true
    );

  return attachments.length ? { attachments } : {};
}

function attachmentFromLocalImagePath(
  value: unknown,
  index: number,
  rootDirectory: string
): ChatImageAttachment | null {
  if (typeof value !== "string" || !path.isAbsolute(value)) {
    return null;
  }

  if (!isPathInsideDirectory(value, rootDirectory)) {
    return null;
  }

  const extension = path.extname(value).toLowerCase();
  const mimeType = IMAGE_MIME_TYPES.get(extension);

  if (!mimeType) {
    return null;
  }

  const relativePath = normalizeRelativePath(
    path.relative(rootDirectory, value)
  );

  if (!relativePath) {
    return null;
  }

  return {
    id: `jsonl-attachment-${index}-${path.basename(value)}`,
    type: "image",
    name: path.basename(value),
    mimeType,
    size: 0,
    path: relativePath,
    url: localFileUrl(value),
  };
}

function extractChangedFilesFromPayload(
  payload: Record<string, unknown>,
  rootDirectory: string
): ChangedFileSummary[] {
  if (payload.type === "patch_apply_end" && isRecord(payload.changes)) {
    return Object.entries(payload.changes)
      .map(([filePath, change]) =>
        changedFileFromPatchChange(filePath, change, rootDirectory)
      )
      .filter((change): change is ChangedFileSummary => Boolean(change));
  }

  const item = payload.item;

  if (
    isRecord(item) &&
    item.type === "file_change" &&
    item.status === "completed" &&
    Array.isArray(item.changes)
  ) {
    return item.changes
      .map((change) =>
        isRecord(change)
          ? changedFileFromPatchChange(change.path, change, rootDirectory)
          : null
      )
      .filter((change): change is ChangedFileSummary => Boolean(change));
  }

  return [];
}

function changedFileFromPatchChange(
  filePath: unknown,
  change: unknown,
  rootDirectory: string
): ChangedFileSummary | null {
  if (typeof filePath !== "string") {
    return null;
  }

  const pathForDisplay = normalizeChangedFilePath(filePath, rootDirectory);
  const kind = isRecord(change) ? normalizeChangedFileKind(change.type) : "update";

  if (!pathForDisplay) {
    return null;
  }

  return {
    path: pathForDisplay,
    kind,
    source: "codex_event",
  };
}

function normalizeChangedFilePath(filePath: string, rootDirectory: string) {
  const relativePath = path.isAbsolute(filePath)
    ? isPathInsideDirectory(filePath, rootDirectory)
      ? path.relative(rootDirectory, filePath)
      : filePath
    : filePath;

  return normalizeRelativePath(relativePath) || filePath;
}

function normalizeChangedFileKind(value: unknown): ChangedFileSummary["kind"] {
  return value === "add" || value === "delete" || value === "update"
    ? value
    : "update";
}

function mergeChangedFiles(
  currentFiles: ChangedFileSummary[],
  nextFiles: ChangedFileSummary[]
) {
  const filesByPath = new Map<string, ChangedFileSummary>();

  for (const file of [...currentFiles, ...nextFiles]) {
    filesByPath.set(file.path, file);
  }

  return [...filesByPath.values()];
}

function isPathInsideDirectory(filePath: string, directory: string) {
  const resolvedFilePath = path.resolve(filePath);
  const resolvedDirectory = path.resolve(directory);
  const relativePath = path.relative(resolvedDirectory, resolvedFilePath);

  return Boolean(relativePath) && !relativePath.startsWith("..") && !path.isAbsolute(relativePath);
}

function localFileUrl(filePath: string) {
  return `nepal-local://asset?path=${encodeURIComponent(filePath)}`;
}
