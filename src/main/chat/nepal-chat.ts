import { access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CodexOptions } from "@openai/codex-sdk";
import { isRecord } from "@shared/data/record";
import type {
  ChangedFileSummary,
  ChatImageAttachment,
  ChatImageAttachmentMode,
  ChatMessage,
  ContextChipSummary,
  ConversationContext,
  ConversationDetail,
  ConversationSummary,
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
  appendConversationMessage,
  readConversationMessages,
  withLocalAttachmentUrls,
} from "../conversation/message-store";
import {
  createTurnId,
  normalizeRelativePath,
  normalizeRequiredText,
  summarizeTitle,
} from "../common/normalization";
import {
  buildCodexInputWithImages,
  CODEX_RUN_TIMEOUT_MS,
  createDefaultCodexThreadOptions,
  formatDuration,
  getCodexSessionsDirectory,
  runCodexJsonTurn,
  type CodexJsonTurnResult,
} from "../codex/codex-runner";
import { mapChatCodexThreadEventToProgress } from "../codex-progress";
import { createNepalAppToolsSession } from "../app-tools/app-tools-http-server";
import {
  assertInsideDirectory,
  ensureProjectCodexSkillLink,
  findNepalStudioSkillsDirectory,
  assertProjectId,
  getProjectDirectory,
} from "../project/project-paths";
import { updateProjectDocument } from "../project/update-project";

const FALLBACK_PROJECT_TITLE = "未命名记忆书";
const APP_TOOLS_BRIDGE_FILE_NAME = "nepal-app-tools-mcp.cjs";
const chatMainDirectory = path.dirname(fileURLToPath(import.meta.url));
const activeChatRunKeys = new Set<string>();
const chatConversationStore = createConversationStore({
  missingConversationMessage: "找不到这个对话。",
  normalizeContext: normalizeWorkspaceConversationContext,
});
const {
  findConversation,
  normalizeConversationId,
  readConversationsFile,
  sortConversations,
  upsertConversation,
} = chatConversationStore;

export type ChatCodexRunnerPayload = {
  appTools?: {
    bridgeEnv: Record<string, string>;
    codexOptions: CodexOptions;
  };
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
    messages: await readProjectConversationMessages(projectDirectory, conversation),
  };
}

export async function resolveConversationCodexSessionPath(
  dataDirectory: string,
  projectId: unknown,
  conversationId: unknown
) {
  const projectDirectory = resolveProjectDirectory(dataDirectory, projectId);
  const conversation = await findConversation(projectDirectory, conversationId);
  const codexSessionPath = conversation.codexSessionPath;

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
  files: unknown,
  mode: unknown = "reference"
): Promise<SaveChatImageAttachmentsResult> {
  const projectDirectory = resolveProjectDirectory(dataDirectory, projectId);
  const result = await saveChatImageAttachmentsToProject(
    projectDirectory,
    files,
    normalizeAttachmentSaveMode(mode)
  );

  if (result.assets.length > 0) {
    const now = new Date().toISOString();

    await updateProjectDocument(dataDirectory, projectId, (document) => ({
      ...document,
      assets: [
        ...document.assets,
        ...result.assets.filter(
          (asset) =>
            !document.assets.some((currentAsset) => currentAsset.id === asset.id)
        ),
      ],
      updatedAt: now,
    }));
  }

  return result;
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
  const activeRunKey = `${normalizedPayload.projectId}:${normalizedPayload.conversationId}`;

  if (activeChatRunKeys.has(activeRunKey)) {
    throw new Error("Codex 正在处理上一轮请求，请等当前运行完成后再发送。");
  }

  activeChatRunKeys.add(activeRunKey);

  try {
    return await runChatTurnSingleFlight(
      dataDirectory,
      normalizedPayload,
      projectDirectory,
      options
    );
  } finally {
    activeChatRunKeys.delete(activeRunKey);
  }
}

async function runChatTurnSingleFlight(
  dataDirectory: string,
  normalizedPayload: RunTurnPayload,
  projectDirectory: string,
  options: RunChatTurnOptions
): Promise<RunTurnResult> {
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
  const turnId = createTurnId(startedAt);
  const userMessage: ChatMessage = {
    id: `${turnId}-user`,
    role: "user",
    content: normalizedPayload.userRequest,
    createdAt: startedAt.toISOString(),
    conversationId: baseConversation.id,
    turnId,
    ...(normalizedPayload.attachments?.length
      ? { attachments: normalizedPayload.attachments }
      : {}),
  };
  const startedConversation = startConversationRun(baseConversation, {
    updatedAt: startedAt.toISOString(),
    lastUserRequest: normalizedPayload.userRequest,
    context: conversationContextFromRunPayload(normalizedPayload),
  });
  const includeCommonPrompt = !baseConversation.codexThreadId;
  const instruction = buildChatInstruction(normalizedPayload, projectDirectory, {
    includeCommonPrompt,
  });
  const codexRunner = options.codexRunner ?? runCodexChatTurn;
  const appToolsSession = await createNepalAppToolsSession({
    dataDirectory,
    defaultPageId: normalizedPayload.context.pageId,
    projectId: normalizedPayload.projectId,
    readVisibleTextForReview: async (input) => {
      const { readVisibleTextForReviewInElectron } = await import(
        "../app-tools/review-renderer"
      );

      return readVisibleTextForReviewInElectron(input);
    },
    renderPagesForReview: async (input) => {
      const { renderPagesForReviewInElectron } = await import(
        "../app-tools/review-renderer"
      );

      return renderPagesForReviewInElectron(input);
    },
    turnId,
  });
  const appTools = await createChatAppToolsConfig(appToolsSession.bridgeEnv);

  try {
    await ensureProjectCodexSkillLink(projectDirectory);
    await upsertConversation(
      projectDirectory,
      conversationsFile,
      startedConversation
    );
    await appendConversationMessage(projectDirectory, userMessage);

    const codexResult = await codexRunner({
      appTools,
      instruction,
      projectDirectory,
      attachments: normalizedPayload.attachments ?? [],
      resumeThreadId: startedConversation.codexThreadId,
      onProgress: options.onProgress,
    });
    const reply = codexResult.value.reply;
    const changedFiles = codexResult.changedFiles
      .map((filePath) => changedFileFromCodexPath(filePath, projectDirectory))
      .filter((file): file is ChangedFileSummary => Boolean(file));
    const assistantMessage: ChatMessage = {
      id: `${turnId}-assistant`,
      role: "assistant",
      content: reply,
      createdAt: new Date().toISOString(),
      conversationId: baseConversation.id,
      turnId,
      ...(changedFiles.length ? { changedFiles } : {}),
    };
    const conversation = updateConversation(startedConversation, {
      updatedAt: new Date().toISOString(),
      status: codexResult.value.action === "question" ? "active" : "completed",
      codexThreadId: codexResult.threadId,
      codexSessionPath: codexResult.sessionPath,
      lastUserRequest: normalizedPayload.userRequest,
      context: conversationContextFromRunPayload(normalizedPayload),
    });

    await appendConversationMessage(projectDirectory, assistantMessage);

    const conversations = await upsertConversation(
      projectDirectory,
      await readConversationsFile(projectDirectory),
      conversation
    );
    const messages = await readProjectConversationMessages(
      projectDirectory,
      conversation
    );

    return {
      conversation,
      conversations,
      messages,
      turnId,
      reply,
      changedFiles,
    };
  } finally {
    appToolsSession.dispose();
  }
}

async function readProjectConversationMessages(
  projectDirectory: string,
  conversation: ConversationSummary
): Promise<ChatMessage[]> {
  const storedMessages = await readConversationMessages(
    projectDirectory,
    conversation.id
  );

  return withLocalAttachmentUrls(projectDirectory, storedMessages);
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
  const attachments = payload.attachments ?? [];
  const projectAssetAttachments = attachments.filter(
    (attachment) => attachment.mode === "project-asset" || Boolean(attachment.assetId)
  );
  const referenceAttachments = attachments.filter(
    (attachment) => !projectAssetAttachments.includes(attachment)
  );

  return [
    `project_path: ${projectDirectory}`,
    `current_tab: ${payload.context.currentTab}`,
    `page_id: ${payload.context.pageId ?? "none"}`,
    "app_tools:",
    "- nepal_app_tools.getProjectSnapshot: read active project/page/asset/validation context; pass includeNotes for fixed project notes and includeAssetMetadata for asset intake.",
    "- nepal_app_tools.getMechanismCatalog: inspect supported mechanisms, slot contracts, skins, and settings before page planning.",
    "- nepal_app_tools.applyProjectNotes: update fixed project notes such as brief.md, arrangement.md, asset-index.md, and plan.md. brief.md is the single place for gift brief, confirmed memories, user original lines, page clues, voice, boundaries, and open questions.",
    "- nepal_app_tools.applyAssetMetadata: update project asset metadata and optionally notes/asset-index.md after app validation.",
    "- nepal_app_tools.validateBookSemantic: validate current or draft pages without writing.",
    "- nepal_app_tools.getPagesSemanticSnapshot: inspect current or draft page content, asset bindings, provenance, and semantic content warnings without writing.",
    "- nepal_app_tools.getPageLayoutSnapshot: inspect lightweight page text layout for visual-only typography, color, empty-space, or overlap repairs.",
    "- nepal_app_tools.applyPageDraft: replace project.json.pages and optionally notes/arrangement.md after app validation.",
    "- nepal_app_tools.applyPageLayoutPatch: patch page.layout.textNodes for visual-only repairs without rewriting full pages or notes.",
    "- nepal_app_tools.renderPagesForReview: capture real Electron preview PNGs plus visible text; pass includeThumbnail for lighter visual checks.",
    "- nepal_app_tools.getSelectedPageVisibleText: inspect the selected page's rendered visible text.",
    "- For page drafting, use app tools for page writes, content snapshots, screenshots, and visible-text self-repair before replying.",
    "selected_paths:",
    formatSelectedPathsForPrompt(payload.context.selectionPaths),
    "context_chips:",
    formatContextChipsForPrompt(payload.chips),
    "project asset attachments (formal memory materials; use assetId for project.json references and source for direct file processing):",
    "attachment_file_metadata: extracted from the uploaded file; capturedAt/gps/camera are metadata facts from the file, but they do not by themselves confirm the user's private story or emotional meaning.",
    formatAttachmentsForPrompt(projectAssetAttachments),
    "reference attachments (chat-only visual references; do not write these into project.json.assets and do not use them as memory-book content unless the user explicitly asks to add them as materials):",
    formatAttachmentsForPrompt(referenceAttachments),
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
        attachment.mode ? `mode=${attachment.mode}` : "",
        attachment.assetId ? `assetId=${attachment.assetId}` : "",
        `source=${attachment.path}`,
        `mime=${attachment.mimeType}`,
        `size=${attachment.size}`,
        ...formatAttachmentExifForPrompt(attachment),
      ].filter(Boolean).join(" | ");
    })
    .join("\n");
}

function normalizeAttachmentSaveMode(value: unknown): ChatImageAttachmentMode {
  return value === "project-asset" ? "project-asset" : "reference";
}

function formatAttachmentExifForPrompt(attachment: ChatImageAttachment) {
  const exif = attachment.exif;

  if (!exif) {
    return [];
  }

  const gps = exif.gps
    ? [
        `gps=${formatCoordinate(exif.gps.latitude)},${formatCoordinate(exif.gps.longitude)}`,
        typeof exif.gps.altitudeMeters === "number"
          ? `altitudeMeters=${Number(exif.gps.altitudeMeters.toFixed(2))}`
          : "",
      ].filter(Boolean).join(" ")
    : "";
  const camera = [exif.cameraMake, exif.cameraModel].filter(Boolean).join(" ");

  return [
    exif.capturedAt ? `capturedAt=${exif.capturedAt}` : "",
    gps,
    camera ? `camera=${camera}` : "",
    exif.orientation ? `orientation=${exif.orientation}` : "",
  ];
}

function formatCoordinate(value: number) {
  return Number(value.toFixed(6));
}

async function runCodexChatTurn({
  appTools,
  instruction,
  projectDirectory,
  attachments,
  resumeThreadId,
  onProgress,
}: ChatCodexRunnerPayload): Promise<CodexTurnResult> {
  const skillsDirectory = await findNepalStudioSkillsDirectory();

  return runCodexJsonTurn({
    collectChangedFiles: true,
    codexOptions: appTools?.codexOptions,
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

async function createChatAppToolsConfig(bridgeEnv: Record<string, string>) {
  const bridgePath = await findAppToolsBridgePath();
  const mcpEnv = {
    ...bridgeEnv,
    ELECTRON_RUN_AS_NODE: "1",
  };
  const codexOptions: CodexOptions = {
    config: {
      mcp_servers: {
        nepal_app_tools: {
          args: [bridgePath],
          command: process.execPath,
          default_tools_approval_mode: "approve",
          env: mcpEnv,
        },
      },
    },
  };

  return {
    bridgeEnv,
    codexOptions,
  };
}

async function findAppToolsBridgePath() {
  const candidates = getAppToolsBridgePathCandidates();

  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Try the next install layout.
    }
  }

  throw new Error(
    `Unable to locate Nepal app tools MCP bridge. Tried: ${candidates.join(", ")}`
  );
}

function getAppToolsBridgePathCandidates() {
  const overridePath = process.env.NEPAL_APP_TOOLS_MCP_BRIDGE?.trim();
  const resourcesPath = getProcessResourcesPath();

  return uniquePaths(
    [
      overridePath || null,
      path.resolve(chatMainDirectory, "../../scripts", APP_TOOLS_BRIDGE_FILE_NAME),
      path.resolve(chatMainDirectory, "../../../scripts", APP_TOOLS_BRIDGE_FILE_NAME),
      resourcesPath
        ? path.join(resourcesPath, "scripts", APP_TOOLS_BRIDGE_FILE_NAME)
        : null,
      resourcesPath
        ? path.join(resourcesPath, "app.asar", "scripts", APP_TOOLS_BRIDGE_FILE_NAME)
        : null,
      resourcesPath
        ? path.join(
            resourcesPath,
            "app.asar.unpacked",
            "scripts",
            APP_TOOLS_BRIDGE_FILE_NAME
          )
        : null,
      path.resolve(process.cwd(), "scripts", APP_TOOLS_BRIDGE_FILE_NAME),
    ].filter((candidate): candidate is string => Boolean(candidate))
  );
}

function getProcessResourcesPath() {
  return (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath;
}

function uniquePaths(paths: string[]) {
  return Array.from(new Set(paths.map((entry) => path.resolve(entry))));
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
    codexThreadId: string;
    codexSessionPath: string;
    lastUserRequest: string;
    context: ConversationContext;
  }
): ConversationSummary {
  return {
    ...conversation,
    updatedAt: patch.updatedAt,
    status: patch.status,
    codexThreadId: patch.codexThreadId,
    codexSessionPath: patch.codexSessionPath,
    lastUserRequest: patch.lastUserRequest,
    context: patch.context,
  };
}

function startConversationRun(
  conversation: ConversationSummary,
  patch: {
    updatedAt: string;
    lastUserRequest: string;
    context: ConversationContext;
  }
): ConversationSummary {
  return {
    ...conversation,
    updatedAt: patch.updatedAt,
    status: "active",
    lastUserRequest: patch.lastUserRequest,
    context: patch.context,
  };
}

function changedFileFromCodexPath(
  filePath: string,
  rootDirectory: string
): ChangedFileSummary | null {
  const pathForDisplay = normalizeChangedFilePath(filePath, rootDirectory);

  if (!pathForDisplay) {
    return null;
  }

  return {
    path: pathForDisplay,
    kind: "update",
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

function isPathInsideDirectory(filePath: string, directory: string) {
  const resolvedFilePath = path.resolve(filePath);
  const resolvedDirectory = path.resolve(directory);
  const relativePath = path.relative(resolvedDirectory, resolvedFilePath);

  return Boolean(relativePath) && !relativePath.startsWith("..") && !path.isAbsolute(relativePath);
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
