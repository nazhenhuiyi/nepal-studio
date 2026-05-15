import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import {
  access,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
  CodexOptions,
  Input,
  ThreadEvent,
  ThreadItem,
  ThreadOptions,
  Usage,
} from "@openai/codex-sdk";
import type {
  BootstrapChatWorkspaceResult,
  ChangedFileSummary,
  ChatImageAttachment,
  ChatMessage,
  ContextChipSummary,
  ConversationContext,
  ConversationDetail,
  ConversationSummary,
  ConversationsFile,
  CurrentProjectContext,
  RestoreRunResult,
  RunProgressEvent,
  RunTurnPayload,
  RunTurnResult,
  SaveChatImageAttachmentsResult,
} from "@shared/types";
import {
  CHAT_IMAGE_ATTACHMENT_LIMIT,
  CHAT_IMAGE_ATTACHMENT_MIME_TYPES,
} from "@shared/types";
import { renderCodexChatTurnPrompt } from "@shared/prompts/codex-chat-turn";

const DEFAULT_PROJECT_ID = "default-nepal-memory-book";
const DEFAULT_PROJECT_TITLE = "未命名记忆书";
const CONVERSATIONS_SCHEMA_VERSION = 1;
const RUN_TIMEOUT_MS = 30 * 60_000;
const CHAT_IMAGE_MIME_TYPE_SET = new Set<string>(CHAT_IMAGE_ATTACHMENT_MIME_TYPES);
const IMAGE_EXTENSIONS = new Set([".gif", ".jpeg", ".jpg", ".png", ".webp"]);

type MessagesFile = {
  schemaVersion: 1;
  messages: ChatMessage[];
};

type ChatRunnerPayload = {
  instruction: string;
  projectDirectory: string;
  attachments: ChatImageAttachment[];
  resumeThreadId?: string;
  onProgress?: (event: RunProgressEvent) => void;
};

type CodexJsonResult = {
  action?: unknown;
  reply?: unknown;
  summary?: unknown;
};

type CodexTurnResult = {
  value: CodexJsonResult;
  threadId: string | null;
  sessionPath?: string;
  usage: Usage | null;
  changedFiles: string[];
};

export async function bootstrapChatWorkspace(
  dataDirectory: string
): Promise<BootstrapChatWorkspaceResult> {
  const projectDirectory = getProjectDirectory(dataDirectory, DEFAULT_PROJECT_ID);
  const now = new Date().toISOString();

  await mkdir(projectDirectory, { recursive: true });
  await Promise.all([
    mkdir(path.join(projectDirectory, "assets", "original"), { recursive: true }),
    mkdir(path.join(projectDirectory, "assets", "chat-inputs"), {
      recursive: true,
    }),
    mkdir(path.join(projectDirectory, "notes"), { recursive: true }),
    mkdir(getRunsDirectory(projectDirectory), { recursive: true }),
    ensureFile(
      path.join(projectDirectory, "project.json"),
      `${JSON.stringify(
        {
          schemaVersion: 1,
          assets: [],
          pages: [],
          createdAt: now,
          updatedAt: now,
        },
        null,
        2
      )}\n`
    ),
    ensureFile(path.join(projectDirectory, "notes", "brief.md"), "# Brief\n\n"),
    ensureFile(
      path.join(projectDirectory, "notes", "memories.md"),
      "# Memories\n\n"
    ),
    ensureFile(
      path.join(projectDirectory, "notes", "asset-index.md"),
      "# Asset Index\n\n"
    ),
    ensureFile(
      path.join(projectDirectory, "notes", "arrangement.md"),
      "# Arrangement\n\n"
    ),
  ]);

  const projectStats = await readProjectMeta(projectDirectory);

  return {
    project: {
      id: DEFAULT_PROJECT_ID,
      title: DEFAULT_PROJECT_TITLE,
      path: projectDirectory,
      createdAt: projectStats.createdAt,
      updatedAt: projectStats.updatedAt,
    },
    context: {
      projectId: DEFAULT_PROJECT_ID,
      projectTitle: DEFAULT_PROJECT_TITLE,
      projectPath: projectDirectory,
      currentTab: "Brief",
      selectionPaths: ["notes/brief.md"],
    },
  };
}

export async function listConversations(
  dataDirectory: string,
  projectId: unknown
): Promise<ConversationSummary[]> {
  const projectDirectory = resolveProjectDirectory(dataDirectory, projectId);
  const conversationsFile = await readConversationsFile(projectDirectory);

  return sortConversations(conversationsFile.conversations);
}

export async function startConversation(
  dataDirectory: string,
  projectId: unknown,
  context: unknown
): Promise<ConversationDetail> {
  const projectDirectory = resolveProjectDirectory(dataDirectory, projectId);
  const conversationsFile = await readConversationsFile(projectDirectory);
  const now = new Date().toISOString();
  const normalizedContext = normalizeConversationContext(context);
  const conversation: ConversationSummary = {
    id: createConversationId(now),
    title: conversationTitleFromContext(normalizedContext),
    createdAt: now,
    updatedAt: now,
    status: "empty",
    context: normalizedContext,
  };

  await writeConversationsFile(projectDirectory, {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations: [...conversationsFile.conversations, conversation],
  });
  await writeMessagesFile(projectDirectory, conversation.id, []);

  return {
    conversation,
    messages: [],
  };
}

export async function loadConversation(
  dataDirectory: string,
  projectId: unknown,
  conversationId: unknown
): Promise<ConversationDetail> {
  const projectDirectory = resolveProjectDirectory(dataDirectory, projectId);
  const conversation = await findConversation(projectDirectory, conversationId);

  return {
    conversation,
    messages: await readConversationMessages(projectDirectory, conversation.id),
  };
}

export async function resolveConversationCodexSessionPath(
  dataDirectory: string,
  projectId: unknown,
  conversationId: unknown
) {
  const projectDirectory = resolveProjectDirectory(dataDirectory, projectId);
  const conversation = await findConversation(projectDirectory, conversationId);
  const codexSessionPath =
    conversation.codexSessionPath ??
    (await findCodexSessionJsonlPath(conversation.codexThreadId ?? null));

  if (!codexSessionPath) {
    throw new Error("当前对话还没有原始 Codex JSONL 文件。");
  }

  assertInsideDirectory(codexSessionPath, getCodexSessionsDirectory());
  await access(codexSessionPath);

  return codexSessionPath;
}

export async function saveChatImageAttachments(
  dataDirectory: string,
  projectId: unknown,
  files: unknown
): Promise<SaveChatImageAttachmentsResult> {
  if (!Array.isArray(files)) {
    throw new TypeError("Chat image attachments are invalid.");
  }

  if (files.length > CHAT_IMAGE_ATTACHMENT_LIMIT) {
    throw new Error(`每轮最多上传 ${CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
  }

  const projectDirectory = resolveProjectDirectory(dataDirectory, projectId);
  const uploadId = createUploadId();
  const attachmentsDirectory = path.join(
    projectDirectory,
    "assets",
    "chat-inputs",
    uploadId
  );
  const attachments: ChatImageAttachment[] = [];

  assertInsideProject(attachmentsDirectory, projectDirectory);
  await mkdir(attachmentsDirectory, { recursive: true });

  for (const [index, file] of files.entries()) {
    const normalizedFile = normalizeChatAttachmentFile(file);
    const fileName = `${String(index + 1).padStart(2, "0")}-${normalizedFile.name}`;
    const targetPath = path.join(attachmentsDirectory, fileName);
    const relativePath = path.posix.join(
      "assets",
      "chat-inputs",
      uploadId,
      fileName
    );

    assertInsideProject(targetPath, projectDirectory);
    await writeFile(targetPath, normalizedFile.content);

    attachments.push({
      id: `${uploadId}-${index + 1}`,
      type: "image",
      name: normalizedFile.name,
      mimeType: normalizedFile.mimeType,
      size: normalizedFile.size,
      path: relativePath,
      url: `data:${normalizedFile.mimeType};base64,${normalizedFile.content.toString("base64")}`,
    });
  }

  return { attachments };
}

export async function runChatTurn(
  dataDirectory: string,
  payload: unknown,
  options: { onProgress?: (event: RunProgressEvent) => void } = {}
): Promise<RunTurnResult> {
  const normalizedPayload = normalizeRunTurnPayload(payload);
  const projectDirectory = resolveProjectDirectory(
    dataDirectory,
    normalizedPayload.projectId
  );
  const conversationsFile = await readConversationsFile(projectDirectory);
  const existingConversation = conversationsFile.conversations.find(
    (conversation) => conversation.id === normalizedPayload.conversationId
  );
  const startedAt = new Date();
  const baseConversation: ConversationSummary = existingConversation ?? {
    id: normalizedPayload.conversationId,
    title: summarizeTitle(normalizedPayload.userRequest),
    createdAt: startedAt.toISOString(),
    updatedAt: startedAt.toISOString(),
    status: "active",
    context: conversationContextFromRunPayload(normalizedPayload),
  };
  const runId = createRunId(startedAt);
  const userMessage: ChatMessage = {
    id: `${runId}-user`,
    role: "user",
    content: normalizedPayload.userRequest,
    createdAt: startedAt.toISOString(),
    conversationId: baseConversation.id,
    ...(normalizedPayload.attachments?.length
      ? { attachments: normalizedPayload.attachments }
      : {}),
  };

  await appendConversationMessages(projectDirectory, baseConversation.id, [
    userMessage,
  ]);

  if (requiresConfirmation(normalizedPayload.userRequest)) {
    const reply =
      "这个请求可能会删除、覆盖或大幅改写项目内容。请确认你希望我执行，并说明要保留哪些内容；确认前我不会修改文件。";
    return finishLocalAssistantTurn({
      projectDirectory,
      conversationsFile,
      conversation: baseConversation,
      payload: normalizedPayload,
      runId,
      reply,
      changedFiles: [],
      status: "active",
    });
  }

  const includeCommonPrompt = !baseConversation.codexThreadId;
  const instruction = buildChatInstruction(normalizedPayload, projectDirectory, {
    includeCommonPrompt,
  });
  const codexResult = await runCodexChatTurn({
    instruction,
    projectDirectory,
    attachments: normalizedPayload.attachments ?? [],
    resumeThreadId: baseConversation.codexThreadId,
    onProgress: options.onProgress,
  });
  const reply = normalizeString(
    codexResult.value.reply,
    "已完成这轮处理。"
  );
  const changedFiles = codexResult.changedFiles.map((filePath) => ({
    path: normalizeRelativePath(filePath) || filePath,
    kind: "update" as const,
    source: "codex_event" as const,
  }));
  const conversation = updateConversation(baseConversation, {
    updatedAt: new Date().toISOString(),
    status: codexResult.value.action === "question" ? "active" : "completed",
    codexThreadId: codexResult.threadId ?? baseConversation.codexThreadId,
    codexSessionPath: codexResult.sessionPath ?? baseConversation.codexSessionPath,
    runId,
    lastUserRequest: normalizedPayload.userRequest,
    context: conversationContextFromRunPayload(normalizedPayload),
  });
  const assistantMessage: ChatMessage = {
    id: `${runId}-assistant`,
    role: "assistant",
    content: reply,
    createdAt: conversation.updatedAt,
    conversationId: conversation.id,
    runId,
    changedFiles,
    canRestore: false,
  };

  await appendConversationMessages(projectDirectory, conversation.id, [
    assistantMessage,
  ]);
  const conversations = await upsertConversation(
    projectDirectory,
    conversationsFile,
    conversation
  );

  return {
    conversation,
    conversations,
    messages: await readConversationMessages(projectDirectory, conversation.id),
    runId,
    reply,
    changedFiles,
  };
}

export async function restoreRun(
  _dataDirectory: string,
  projectId: unknown,
  runId: unknown
): Promise<RestoreRunResult> {
  return {
    projectId: normalizeProjectId(projectId),
    runId: normalizeRunId(runId),
    restoredFiles: [],
    restoredAt: new Date().toISOString(),
  };
}

function finishLocalAssistantTurn({
  projectDirectory,
  conversationsFile,
  conversation,
  payload,
  runId,
  reply,
  changedFiles,
  status,
}: {
  projectDirectory: string;
  conversationsFile: ConversationsFile;
  conversation: ConversationSummary;
  payload: RunTurnPayload;
  runId: string;
  reply: string;
  changedFiles: ChangedFileSummary[];
  status: ConversationSummary["status"];
}): Promise<RunTurnResult> {
  const updatedConversation = updateConversation(conversation, {
    updatedAt: new Date().toISOString(),
    status,
    runId,
    lastUserRequest: payload.userRequest,
    context: conversationContextFromRunPayload(payload),
  });
  const assistantMessage: ChatMessage = {
    id: `${runId}-assistant`,
    role: "assistant",
    content: reply,
    createdAt: updatedConversation.updatedAt,
    conversationId: updatedConversation.id,
    runId,
    changedFiles,
    canRestore: false,
  };

  return appendConversationMessages(projectDirectory, updatedConversation.id, [
    assistantMessage,
  ])
    .then(() =>
      upsertConversation(projectDirectory, conversationsFile, updatedConversation)
    )
    .then(async (conversations) => ({
      conversation: updatedConversation,
      conversations,
      messages: await readConversationMessages(
        projectDirectory,
        updatedConversation.id
      ),
      runId,
      reply,
      changedFiles,
    }));
}

function buildChatInstruction(
  payload: RunTurnPayload,
  projectDirectory: string,
  options: { includeCommonPrompt?: boolean } = {}
) {
  return renderCodexChatTurnPrompt(
    {
      context: formatPromptContext(payload, projectDirectory),
      user_request: payload.userRequest,
    },
    {
      includeCommonPrompt: options.includeCommonPrompt ?? true,
    }
  );
}

function formatPromptContext(payload: RunTurnPayload, projectDirectory: string) {
  return [
    `project_path: ${projectDirectory}`,
    `current_tab: ${payload.context.currentTab}`,
    `page_id: ${payload.context.pageId ?? "none"}`,
    "selected_paths:",
    formatSelectedPathsForPrompt(payload.context.selectionPaths),
    "context_chips:",
    formatContextChipsForPrompt(payload.chips),
    "attachments:",
    formatAttachmentsForPrompt(payload.attachments ?? []),
  ].join("\n");
}

function formatSelectedPathsForPrompt(selectionPaths: string[]) {
  return selectionPaths.length > 0
    ? selectionPaths.map((selectedPath) => `- ${selectedPath}`).join("\n")
    : "- none";
}

function formatContextChipsForPrompt(chips: ContextChipSummary[]) {
  if (chips.length === 0) {
    return "- none";
  }

  return chips
    .map((chip) => {
      const parts = [
        `- ${chip.type}: ${chip.label}`,
        chip.value ? `value=${chip.value}` : "",
        chip.sourcePath ? `source=${chip.sourcePath}` : "",
      ].filter(Boolean);

      return parts.join(" | ");
    })
    .join("\n");
}

function formatAttachmentsForPrompt(attachments: ChatImageAttachment[]) {
  if (attachments.length === 0) {
    return "- none";
  }

  return attachments
    .map((attachment) => {
      return [
        `- image: ${attachment.name}`,
        `source=${attachment.path}`,
        `mime=${attachment.mimeType}`,
        `size=${attachment.size}`,
      ].join(" | ");
    })
    .join("\n");
}

function buildCodexInput(
  instruction: string,
  attachments: ChatImageAttachment[],
  projectDirectory: string
): Input {
  if (attachments.length === 0) {
    return instruction;
  }

  return [
    { type: "text", text: instruction },
    ...attachments.map((attachment) => ({
      type: "local_image" as const,
      path: resolveChatAttachmentPath(projectDirectory, attachment),
    })),
  ];
}

async function runCodexChatTurn({
  instruction,
  projectDirectory,
  attachments,
  resumeThreadId,
  onProgress,
}: ChatRunnerPayload): Promise<CodexTurnResult> {
  const { Codex } = await import("@openai/codex-sdk");
  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), RUN_TIMEOUT_MS);

  try {
    const codex = new Codex(getCodexOptions());
    const threadOptions = getCodexThreadOptions(projectDirectory);
    const thread = resumeThreadId
      ? codex.resumeThread(resumeThreadId, threadOptions)
      : codex.startThread(threadOptions);
    const streamedTurn = await thread.runStreamed(
      buildCodexInput(instruction, attachments, projectDirectory),
      {
        outputSchema: {
          type: "object",
          properties: {
            action: {
              type: "string",
              enum: ["updated", "question", "suggestion"],
            },
            reply: { type: "string" },
            summary: { type: "string" },
          },
          required: ["action", "reply", "summary"],
          additionalProperties: false,
        },
        signal: abortController.signal,
      }
    );
    const collected = await collectCodexJsonFromStream(
      streamedTurn.events,
      onProgress
    );
    const sessionPath = await findCodexSessionJsonlPath(thread.id);

    return {
      ...collected,
      threadId: thread.id,
      ...(sessionPath ? { sessionPath } : {}),
    };
  } catch (error) {
    if (abortController.signal.aborted) {
      throw new Error(
        `Codex 这轮运行超过 ${formatDuration(RUN_TIMEOUT_MS)}，已自动停止。可以稍后重试，或先缩小本轮请求范围。`
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function collectCodexJsonFromStream(
  events: AsyncIterable<ThreadEvent>,
  onProgress?: (event: RunProgressEvent) => void
): Promise<Omit<CodexTurnResult, "threadId">> {
  let finalResponse = "";
  let usage: Usage | null = null;
  let turnFailure: { message: string } | null = null;
  const changedFiles = new Set<string>();

  for await (const event of events) {
    const progressEvent = mapCodexThreadEventToProgress(event);

    if (progressEvent) {
      onProgress?.(progressEvent);
    }

    if (event.type === "item.completed") {
      if (event.item.type === "agent_message") {
        finalResponse = event.item.text;
      } else if (
        event.item.type === "file_change" &&
        event.item.status === "completed"
      ) {
        for (const change of event.item.changes) {
          changedFiles.add(change.path);
        }
      }
    } else if (event.type === "turn.completed") {
      usage = event.usage;
    } else if (event.type === "turn.failed") {
      turnFailure = event.error;
      break;
    } else if (event.type === "error") {
      turnFailure = { message: event.message };
      break;
    }
  }

  if (turnFailure) {
    throw new Error(turnFailure.message);
  }

  return {
    value: parseCodexJsonResult(finalResponse),
    usage,
    changedFiles: [...changedFiles],
  };
}

function parseCodexJsonResult(value: string): CodexJsonResult {
  try {
    const parsed = JSON.parse(value);

    return isRecord(parsed)
      ? parsed
      : { action: "suggestion", reply: value, summary: value };
  } catch {
    return { action: "suggestion", reply: value, summary: value };
  }
}

function mapCodexThreadEventToProgress(
  event: ThreadEvent,
  now = new Date()
): RunProgressEvent | null {
  const createdAt = now.toISOString();

  switch (event.type) {
    case "thread.started":
    case "turn.started":
    case "turn.completed":
      return null;
    case "turn.failed":
      return createProgressEvent(
        "error",
        "failed",
        "Codex 处理失败",
        event.error.message,
        createdAt,
        "turn"
      );
    case "error":
      return createProgressEvent(
        "error",
        "failed",
        "Codex 流式事件异常",
        event.message,
        createdAt,
        "stream"
      );
    case "item.started":
    case "item.updated":
    case "item.completed":
      return mapCodexItemToProgress(event.item, event.type, createdAt);
    default:
      return null;
  }
}

function mapCodexItemToProgress(
  item: ThreadItem,
  eventType: "item.started" | "item.updated" | "item.completed",
  createdAt: string
) {
  const status = itemProgressStatus(item, eventType);

  switch (item.type) {
    case "reasoning":
      return createProgressEvent(
        "reasoning",
        status,
        status === "completed" ? "已梳理创作思路" : "正在梳理创作思路",
        item.text,
        createdAt,
        item.id
      );
    case "command_execution":
      return createProgressEvent(
        "command",
        status,
        describeCommandAction(item.command, status),
        item.status === "failed" ? item.aggregated_output || item.command : item.command,
        createdAt,
        item.id
      );
    case "mcp_tool_call":
      return createProgressEvent(
        "tool",
        status,
        status === "failed"
          ? `${item.server}/${item.tool} 调用失败`
          : status === "completed"
            ? `已使用 ${item.server}/${item.tool}`
            : `正在使用 ${item.server}/${item.tool}`,
        item.error?.message,
        createdAt,
        item.id
      );
    case "file_change":
      return createProgressEvent(
        "file",
        status,
        item.status === "failed"
          ? "文件更新失败"
          : status === "completed"
            ? describeCompletedFileChanges(item.changes)
            : "正在更新项目文件",
        item.changes
          .map((change) => `${formatPatchChangeKind(change.kind)} ${change.path}`)
          .join("\n"),
        createdAt,
        item.id
      );
    case "agent_message":
      return createProgressEvent(
        "message",
        status,
        status === "completed" ? "已生成回复" : "正在整理回复",
        undefined,
        createdAt,
        item.id
      );
    case "todo_list": {
      const nextTodo = item.items.find((todo) => !todo.completed);
      return createProgressEvent(
        "reasoning",
        status,
        nextTodo
          ? `正在处理：${truncateProgressTitle(nextTodo.text)}`
          : status === "completed"
            ? "已完成创作步骤"
            : "正在收尾创作步骤",
        item.items
          .slice(0, 4)
          .map((todo) => `${todo.completed ? "已完成" : "待处理"}：${todo.text}`)
          .join("\n"),
        createdAt,
        item.id
      );
    }
    case "web_search":
      return createProgressEvent(
        "tool",
        status,
        status === "completed" ? "已检索资料" : "正在检索资料",
        item.query,
        createdAt,
        item.id
      );
    case "error":
      return createProgressEvent(
        "error",
        "failed",
        "Codex 返回错误",
        item.message,
        createdAt,
        item.id
      );
    default:
      return null;
  }
}

function getCodexThreadOptions(projectDirectory: string): ThreadOptions {
  return {
    approvalPolicy: "never",
    modelReasoningEffort: "medium",
    networkAccessEnabled: false,
    sandboxMode: "workspace-write",
    skipGitRepoCheck: true,
    webSearchMode: "disabled",
    workingDirectory: projectDirectory,
  };
}

function getCodexOptions(): CodexOptions {
  const apiKey = process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY;

  return apiKey ? { apiKey } : {};
}

function updateConversation(
  conversation: ConversationSummary,
  patch: {
    updatedAt: string;
    status: ConversationSummary["status"];
    codexThreadId?: string;
    codexSessionPath?: string;
    runId: string;
    lastUserRequest: string;
    context: ConversationContext;
  }
): ConversationSummary {
  const runIds = conversation.runIds?.includes(patch.runId)
    ? conversation.runIds
    : [...(conversation.runIds ?? []), patch.runId];

  return {
    ...conversation,
    updatedAt: patch.updatedAt,
    status: patch.status,
    ...(patch.codexThreadId ? { codexThreadId: patch.codexThreadId } : {}),
    ...(patch.codexSessionPath ? { codexSessionPath: patch.codexSessionPath } : {}),
    runIds,
    lastUserRequest: patch.lastUserRequest,
    context: patch.context,
  };
}

async function readConversationsFile(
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

async function writeConversationsFile(
  projectDirectory: string,
  conversationsFile: ConversationsFile
) {
  await writeJsonFile(getConversationsFilePath(projectDirectory), {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations: sortConversations(conversationsFile.conversations),
  } satisfies ConversationsFile);
}

async function upsertConversation(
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

async function findConversation(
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

async function appendConversationMessages(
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

async function readConversationMessages(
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

async function writeMessagesFile(
  projectDirectory: string,
  conversationId: string,
  messages: ChatMessage[]
) {
  await writeJsonFile(getMessagesFilePath(projectDirectory, conversationId), {
    schemaVersion: 1,
    messages,
  } satisfies MessagesFile);
}

function getProjectDirectory(dataDirectory: string, projectId: string) {
  assertProjectId(projectId);
  return path.join(dataDirectory, "projects", projectId);
}

function resolveProjectDirectory(dataDirectory: string, projectId: unknown) {
  const projectDirectory = getProjectDirectory(dataDirectory, normalizeProjectId(projectId));
  assertInsideDirectory(projectDirectory, path.join(dataDirectory, "projects"));
  return projectDirectory;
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

async function readProjectMeta(projectDirectory: string) {
  type ProjectMeta = { createdAt?: string; updatedAt?: string };
  const projectJson = await readJsonFile<ProjectMeta>(
    path.join(projectDirectory, "project.json")
  ).catch<ProjectMeta>(() => ({}));
  const fallback = new Date().toISOString();

  return {
    createdAt: projectJson.createdAt ?? fallback,
    updatedAt: projectJson.updatedAt ?? fallback,
  };
}

async function ensureFile(filePath: string, content: string) {
  await mkdir(path.dirname(filePath), { recursive: true });
  if (!existsSync(filePath)) {
    await writeFile(filePath, content, "utf8");
  }
}

function normalizeRunTurnPayload(payload: unknown): RunTurnPayload {
  if (!isRecord(payload)) {
    throw new TypeError("Chat turn payload is invalid.");
  }

  return {
    projectId: normalizeProjectId(payload.projectId),
    conversationId: normalizeConversationId(payload.conversationId),
    userRequest: normalizeRequiredText(payload.userRequest, "用户请求不能为空。"),
    context: normalizeCurrentProjectContext(payload.context),
    chips: normalizeContextChips(payload.chips),
    attachments: normalizeChatImageAttachments(payload.attachments),
  };
}

function normalizeCurrentProjectContext(value: unknown): CurrentProjectContext {
  if (!isRecord(value)) {
    throw new TypeError("Project context is invalid.");
  }

  return {
    projectId: normalizeProjectId(value.projectId),
    projectTitle:
      typeof value.projectTitle === "string"
        ? value.projectTitle.slice(0, 160)
        : DEFAULT_PROJECT_TITLE,
    projectPath: typeof value.projectPath === "string" ? value.projectPath : "",
    currentTab: normalizeWorkspaceTab(value.currentTab),
    ...(typeof value.pageId === "string" && value.pageId.trim()
      ? { pageId: value.pageId.trim().slice(0, 120) }
      : {}),
    selectionPaths: Array.isArray(value.selectionPaths)
      ? value.selectionPaths
          .filter((entry): entry is string => typeof entry === "string")
          .slice(0, 12)
      : [],
  };
}

function normalizeConversationContext(value: unknown): ConversationContext {
  if (!isRecord(value)) {
    return { tab: "Brief", selectionPaths: [], chips: [] };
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

function conversationContextFromRunPayload(payload: RunTurnPayload): ConversationContext {
  return {
    tab: payload.context.currentTab,
    ...(payload.context.pageId ? { pageId: payload.context.pageId } : {}),
    selectionPaths: payload.context.selectionPaths,
    chips: payload.chips,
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

function normalizeChatImageAttachments(value: unknown): ChatImageAttachment[] {
  if (!Array.isArray(value)) {
    return [];
  }

  if (value.length > CHAT_IMAGE_ATTACHMENT_LIMIT) {
    throw new Error(`每轮最多上传 ${CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
  }

  return value
    .map((attachment, index): ChatImageAttachment | null => {
      if (!isRecord(attachment) || attachment.type !== "image") {
        return null;
      }

      const normalizedPath = normalizeChatAttachmentRelativePath(attachment.path);
      const mimeType =
        typeof attachment.mimeType === "string" &&
        CHAT_IMAGE_MIME_TYPE_SET.has(attachment.mimeType)
          ? attachment.mimeType
          : undefined;
      const size =
        typeof attachment.size === "number" && Number.isFinite(attachment.size)
          ? Math.max(0, Math.round(attachment.size))
          : 0;

      if (!normalizedPath || !mimeType || !isImageFile(normalizedPath)) {
        return null;
      }

      return {
        id:
          typeof attachment.id === "string" && attachment.id.trim()
            ? attachment.id.trim().slice(0, 160)
            : `chat-image-${index + 1}`,
        type: "image",
        name:
          typeof attachment.name === "string" && attachment.name.trim()
            ? attachment.name.trim().slice(0, 160)
            : path.basename(normalizedPath),
        mimeType,
        size,
        path: normalizedPath,
        ...(typeof attachment.url === "string" &&
        attachment.url.startsWith("data:image/")
          ? { url: attachment.url }
          : {}),
      };
    })
    .filter((attachment): attachment is ChatImageAttachment => attachment !== null);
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

function normalizeChatAttachmentFile(value: unknown) {
  if (!isRecord(value)) {
    throw new TypeError("Chat image attachment is invalid.");
  }

  const mimeType = typeof value.mimeType === "string" ? value.mimeType : "";
  const sourceName = typeof value.name === "string" ? value.name : "image.png";
  const extension = extensionForMimeType(mimeType);
  const content = Buffer.from(value.content as ArrayBuffer);
  const size = typeof value.size === "number" ? value.size : content.byteLength;

  if (!CHAT_IMAGE_MIME_TYPE_SET.has(mimeType) || !extension) {
    throw new Error("Only png, jpg, webp, and gif images can be attached.");
  }

  return {
    name: `${safeAssetBaseName(path.parse(sourceName).name)}${extension}`,
    mimeType,
    size,
    content,
  };
}

function extensionForMimeType(mimeType: string) {
  switch (mimeType) {
    case "image/gif":
      return ".gif";
    case "image/jpeg":
      return ".jpg";
    case "image/png":
      return ".png";
    case "image/webp":
      return ".webp";
    default:
      return "";
  }
}

function safeAssetBaseName(value: string) {
  return (
    value
      .normalize("NFKD")
      .replace(/[^\w.-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "image"
  );
}

function normalizeWorkspaceTab(value: unknown): CurrentProjectContext["currentTab"] {
  return value === "Memories" ||
    value === "Assets" ||
    value === "Arrangement"
    ? value
    : "Brief";
}

function sortConversations(conversations: ConversationSummary[]) {
  return [...conversations].sort(
    (left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt)
  );
}

function conversationTitleFromContext(context: ConversationContext) {
  const intent = context.chips?.find((chip) => chip.type === "intent")?.label;
  return intent ? `${intent} 对话` : "新对话";
}

function summarizeTitle(content: string) {
  const firstLine = content.trim().split(/\r?\n/)[0]?.trim() ?? "";

  if (!firstLine) {
    return "未命名对话";
  }

  return firstLine.length > 18 ? `${firstLine.slice(0, 18)}...` : firstLine;
}

function requiresConfirmation(userRequest: string) {
  const normalized = userRequest.trim();
  const destructive =
    /(删除|清空|覆盖|重置|抹掉|全部改写|全部替换|remove|delete|overwrite|reset)/i.test(
      normalized
    );
  const confirmed = /(确认|可以执行|请执行|我确认|yes|confirm)/i.test(normalized);

  return destructive && !confirmed;
}

function normalizeConversationId(value: unknown) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,160}$/.test(value)) {
    throw new TypeError("Conversation id is invalid.");
  }

  return value;
}

function normalizeProjectId(value: unknown) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,120}$/.test(value)) {
    throw new TypeError("Project id is invalid.");
  }

  return value;
}

function assertProjectId(value: string) {
  normalizeProjectId(value);
}

function normalizeRunId(value: unknown) {
  if (typeof value !== "string" || !isRunId(value)) {
    throw new TypeError("Run id is invalid.");
  }

  return value;
}

function isRunId(value: string) {
  return /^\d{14}-[a-zA-Z0-9_-]{8,40}$/.test(value);
}

function createConversationId(now = new Date().toISOString()) {
  return `conv-${now.replace(/\D/g, "").slice(0, 14)}-${randomUUID().slice(0, 8)}`;
}

function createRunId(now = new Date()) {
  return `${now.toISOString().replace(/\D/g, "").slice(0, 14)}-${randomUUID().slice(0, 8)}`;
}

function createUploadId() {
  return `upload-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}-${randomUUID().slice(0, 8)}`;
}

function normalizeRequiredText(value: unknown, emptyMessage: string) {
  if (typeof value !== "string" || !value.trim()) {
    throw new TypeError(emptyMessage);
  }

  return value.trim().slice(0, 20_000);
}

function normalizeString(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, 20_000)
    : fallback;
}

function normalizeRelativePath(value: string) {
  const normalized = value.trim().split(path.sep).join("/");

  if (!normalized || normalized.startsWith("/") || normalized.includes("..")) {
    return "";
  }

  return normalized;
}

function normalizeChatAttachmentRelativePath(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  const normalized = normalizeRelativePath(value);
  return normalized.startsWith("assets/chat-inputs/") ? normalized : "";
}

function resolveChatAttachmentPath(
  projectDirectory: string,
  attachment: ChatImageAttachment
) {
  const normalizedPath = normalizeChatAttachmentRelativePath(attachment.path);

  if (!normalizedPath || !isImageFile(normalizedPath)) {
    throw new Error("Chat image attachment path is invalid.");
  }

  const absolutePath = path.join(projectDirectory, ...normalizedPath.split("/"));

  assertInsideProject(absolutePath, projectDirectory);
  return absolutePath;
}

function isImageFile(fileName: string) {
  return IMAGE_EXTENSIONS.has(path.extname(fileName).toLowerCase());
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

function isConversationStatus(value: unknown): value is ConversationSummary["status"] {
  return (
    value === "empty" ||
    value === "active" ||
    value === "completed" ||
    value === "archived"
  );
}

function itemProgressStatus(
  item: ThreadItem,
  eventType: "item.started" | "item.updated" | "item.completed"
): RunProgressEvent["status"] {
  if ("status" in item && item.status === "failed") {
    return "failed";
  }

  return eventType === "item.completed" ? "completed" : "in_progress";
}

function createProgressEvent(
  kind: RunProgressEvent["kind"],
  status: RunProgressEvent["status"],
  title: string,
  detail: string | undefined,
  createdAt: string,
  sourceId: string
): RunProgressEvent {
  return {
    id: `progress_${sourceId}`,
    kind,
    status,
    title,
    ...(detail?.trim() ? { detail: compactProgressDetail(detail) } : {}),
    createdAt,
  };
}

function describeCommandAction(
  command: string,
  status: RunProgressEvent["status"]
) {
  if (/\b(vitest|npm\s+(run\s+)?test|pnpm\s+(run\s+)?test|tsc)\b/i.test(command)) {
    return status === "completed" ? "检查已完成" : "正在检查项目";
  }

  if (/^\s*(rg|find|ls|sed|nl|cat|head|tail|pwd)\b/i.test(command)) {
    return status === "completed" ? "已查看项目文件" : "正在查看项目文件";
  }

  return status === "completed" ? "命令已完成" : "正在执行命令";
}

function describeCompletedFileChanges(
  changes: Extract<ThreadItem, { type: "file_change" }>["changes"]
) {
  if (changes.length === 1) {
    const [change] = changes;
    return `${formatPatchChangeKind(change.kind)} ${change.path}`;
  }

  return `已更新 ${changes.length} 个项目文件`;
}

function formatPatchChangeKind(
  kind: Extract<ThreadItem, { type: "file_change" }>["changes"][number]["kind"]
) {
  switch (kind) {
    case "add":
      return "新增";
    case "delete":
      return "删除";
    case "update":
      return "更新";
    default:
      return "更新";
  }
}

function truncateProgressTitle(title: string) {
  const normalizedTitle = title.replace(/\s+/g, " ").trim();
  return normalizedTitle.length > 48
    ? `${normalizedTitle.slice(0, 48)}...`
    : normalizedTitle;
}

function compactProgressDetail(detail: string) {
  const normalized = detail.replace(/\s+/g, " ").trim();
  return normalized.length > 180 ? `${normalized.slice(0, 180)}...` : normalized;
}

function formatDuration(milliseconds: number) {
  const minutes = Math.round(milliseconds / 60_000);
  return `${minutes} 分钟`;
}

async function findCodexSessionJsonlPath(threadId: string | null) {
  if (!threadId?.trim()) {
    return undefined;
  }

  return findFileBySuffix(getCodexSessionsDirectory(), `${threadId.trim()}.jsonl`);
}

async function findFileBySuffix(
  directory: string,
  suffix: string
): Promise<string | undefined> {
  const entries = await readdir(directory, { withFileTypes: true }).catch(() => []);

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isFile() && entry.name.endsWith(suffix)) {
      return entryPath;
    }

    if (entry.isDirectory()) {
      const found = await findFileBySuffix(entryPath, suffix);

      if (found) {
        return found;
      }
    }
  }

  return undefined;
}

function getCodexSessionsDirectory() {
  return path.join(process.env.CODEX_HOME || path.join(os.homedir(), ".codex"), "sessions");
}

function assertInsideProject(filePath: string, projectDirectory: string) {
  assertInsideDirectory(filePath, projectDirectory);
}

function assertInsideDirectory(filePath: string, directory: string) {
  const resolvedFilePath = path.resolve(filePath);
  const resolvedDirectory = path.resolve(directory);
  const relativePath = path.relative(resolvedDirectory, resolvedFilePath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw new Error("Path is outside the allowed directory.");
  }
}

async function writeJsonFile(filePath: string, value: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function readJsonFile<T>(filePath: string): Promise<T> {
  return JSON.parse(await readFile(filePath, "utf8")) as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
