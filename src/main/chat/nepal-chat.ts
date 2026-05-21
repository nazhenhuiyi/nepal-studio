import { access } from "node:fs/promises";
import path from "node:path";
import { isRecord } from "@shared/data/record";
import type {
  ChangedFileSummary,
  ChatImageAttachment,
  ChatMessage,
  ContextChipSummary,
  ConversationContext,
  ConversationDetail,
  ConversationSummary,
  ConversationsFile,
  CurrentProjectContext,
  RunProgressEvent,
  RunTurnPayload,
  RunTurnResult,
  SaveChatImageAttachmentsResult,
} from "@shared/types";
import { renderCodexChatTurnPrompt } from "@shared/prompts/codex-chat-turn";
import {
  normalizeChatImageAttachments,
  resolveChatAttachmentPath,
  saveChatImageAttachmentsToProject,
} from "./chat-attachment-store";
import {
  createConversationStore,
  normalizeWorkspaceConversationContext,
} from "../conversation/conversation-store";
import {
  createRunId,
  normalizeRelativePath,
  normalizeRequiredText,
  summarizeTitle,
} from "../common/normalization";
import {
  buildCodexInputWithImages,
  CODEX_RUN_TIMEOUT_MS,
  createDefaultCodexThreadOptions,
  findCodexSessionJsonlPath,
  formatDuration,
  getCodexSessionsDirectory,
  runCodexJsonTurn,
  type CodexJsonTurnResult,
} from "../codex/codex-runner";
import { mapChatCodexThreadEventToProgress } from "../codex-progress";
import {
  assertInsideDirectory,
  ensureProjectCodexSkillLink,
  findNepalStudioSkillsDirectory,
  assertProjectId,
  getProjectDirectory,
} from "../project/project-paths";

const FALLBACK_PROJECT_TITLE = "未命名记忆书";
const chatConversationStore = createConversationStore({
  missingConversationMessage: "找不到这个对话。",
  normalizeContext: normalizeWorkspaceConversationContext,
});
const {
  appendConversationMessages,
  findConversation,
  normalizeConversationId,
  readConversationMessages,
  readConversationsFile,
  sortConversations,
  upsertConversation,
} = chatConversationStore;

export type ChatCodexRunnerPayload = {
  instruction: string;
  projectDirectory: string;
  attachments: ChatImageAttachment[];
  resumeThreadId?: string;
  onProgress?: (event: RunProgressEvent) => void;
};

type ChatCodexAction = "updated" | "question" | "suggestion";

export type CodexJsonResult = {
  action: ChatCodexAction;
  reply: string;
  summary: string;
};

export type CodexTurnResult = CodexJsonTurnResult<CodexJsonResult>;

export type ChatCodexRunner = (
  payload: ChatCodexRunnerPayload
) => Promise<CodexTurnResult>;

export type RunChatTurnOptions = {
  onProgress?: (event: RunProgressEvent) => void;
  codexRunner?: ChatCodexRunner;
};

export async function listConversations(
  dataDirectory: string,
  projectId: unknown
): Promise<ConversationSummary[]> {
  const projectDirectory = resolveProjectDirectory(dataDirectory, projectId);
  const conversationsFile = await readConversationsFile(projectDirectory);

  return sortConversations(conversationsFile.conversations);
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
  const projectDirectory = resolveProjectDirectory(dataDirectory, projectId);

  return saveChatImageAttachmentsToProject(projectDirectory, files);
}

export async function runChatTurn(
  dataDirectory: string,
  payload: unknown,
  options: RunChatTurnOptions = {}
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
    title: summarizeTitle(normalizedPayload.userRequest, "未命名对话"),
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
  const codexRunner = options.codexRunner ?? runCodexChatTurn;

  await ensureProjectCodexSkillLink(projectDirectory);

  const codexResult = await codexRunner({
    instruction,
    projectDirectory,
    attachments: normalizedPayload.attachments ?? [],
    resumeThreadId: baseConversation.codexThreadId,
    onProgress: options.onProgress,
  });
  const reply = codexResult.value.reply;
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

async function runCodexChatTurn({
  instruction,
  projectDirectory,
  attachments,
  resumeThreadId,
  onProgress,
}: ChatCodexRunnerPayload): Promise<CodexTurnResult> {
  const skillsDirectory = await findNepalStudioSkillsDirectory();

  return runCodexJsonTurn({
    collectChangedFiles: true,
    input: buildCodexInputWithImages(instruction, attachments, (attachment) =>
      resolveChatAttachmentPath(projectDirectory, attachment)
    ),
    mapProgressEvent: mapChatCodexThreadEventToProgress,
    onProgress,
    outputSchema: chatCodexOutputSchema,
    parseResponse: parseCodexJsonResult,
    resumeThreadId,
    threadOptions: {
      ...createDefaultCodexThreadOptions({
        sandboxMode: "workspace-write",
      }),
      ...(skillsDirectory
        ? { additionalDirectories: [skillsDirectory] }
        : {}),
    },
    timeoutMessage: `Codex 这轮运行超过 ${formatDuration(CODEX_RUN_TIMEOUT_MS)}，已自动停止。可以稍后重试，或先缩小本轮请求范围。`,
    workingDirectory: projectDirectory,
  });
}

const chatCodexOutputSchema = {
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
} as const;

function parseCodexJsonResult(value: string): CodexJsonResult {
  const parsed = JSON.parse(value);

  if (!isRecord(parsed)) {
    throw new TypeError("Codex chat response must be a JSON object.");
  }

  if (
    !isChatCodexAction(parsed.action) ||
    typeof parsed.reply !== "string" ||
    typeof parsed.summary !== "string"
  ) {
    throw new TypeError("Codex chat response does not match the expected shape.");
  }

  return {
    action: parsed.action,
    reply: parsed.reply,
    summary: parsed.summary,
  };
}

function isChatCodexAction(value: unknown): value is ChatCodexAction {
  return value === "updated" || value === "question" || value === "suggestion";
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

function resolveProjectDirectory(dataDirectory: string, projectId: unknown) {
  const projectDirectory = getProjectDirectory(dataDirectory, normalizeProjectId(projectId));
  assertInsideDirectory(projectDirectory, path.join(dataDirectory, "projects"));
  return projectDirectory;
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
        : FALLBACK_PROJECT_TITLE,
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

function normalizeWorkspaceTab(value: unknown): CurrentProjectContext["currentTab"] {
  return value === "Memory" ||
    value === "Assets" ||
    value === "Arrangement"
    ? value
    : "Memory";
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

function normalizeProjectId(value: unknown) {
  assertProjectId(value);
  return value;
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
