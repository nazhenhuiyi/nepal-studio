import { randomUUID } from "node:crypto";
import {
  access,
  copyFile,
  mkdir,
  readdir,
  readFile,
  stat,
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
  AddLibraryAssetToProjectResult,
  Asset,
  ChangedFileSummary,
  ChatImageAttachment,
  ChatMessage,
  ConversationDetail,
  ConversationSummary,
  ConversationsFile,
  GeneratedLibraryAsset,
  LibraryAssetCategory,
  LibraryFile,
  LibraryRunTurnPayload,
  LibraryRunTurnResult,
  RunProgressEvent,
  SaveChatImageAttachmentsResult,
} from "@shared/types";
import {
  CHAT_IMAGE_ATTACHMENT_LIMIT,
  CHAT_IMAGE_ATTACHMENT_MAX_BYTES,
} from "@shared/types";
import { renderLibraryAssetGenerationPrompt } from "@shared/prompts/library-asset-generation";
import {
  assertInsideDirectory,
  assertProjectId,
  getProjectDirectory,
} from "../project/project-paths";
import { readProject } from "../project/read-project";
import { updateProjectDocument } from "../project/update-project";

const LIBRARY_SCHEMA_VERSION = 1;
const CONVERSATIONS_SCHEMA_VERSION = 1;
const RUN_TIMEOUT_MS = 30 * 60_000;
const DEFAULT_IMAGE_MODEL = "gpt-image-1.5";
const DEFAULT_IMAGE_SIZE = "1024x1024";
const GENERATED_ASSET_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const LIBRARY_REFERENCE_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const LIBRARY_REFERENCE_IMAGE_EXTENSIONS = new Set([
  ".jpeg",
  ".jpg",
  ".png",
  ".webp",
]);
const LIBRARY_ASSET_CATEGORIES = new Set<LibraryAssetCategory>([
  "sticker",
  "background",
  "texture",
  "border",
  "mechanism",
  "other",
]);

type MessagesFile = {
  schemaVersion: 1;
  messages: ChatMessage[];
};

type PlannedLibraryAsset = {
  title: string;
  description?: string;
  prompt: string;
  tags: string[];
  category: LibraryAssetCategory;
};

type LibraryPlannerResult = {
  value: {
    action?: unknown;
    reply?: unknown;
    summary?: unknown;
    assets?: unknown;
  };
  threadId: string | null;
  sessionPath?: string;
  usage: Usage | null;
};

type LibraryPlanner = (input: {
  userRequest: string;
  libraryDirectory: string;
  attachments: ChatImageAttachment[];
  resumeThreadId?: string;
  onProgress?: (event: RunProgressEvent) => void;
}) => Promise<LibraryPlannerResult>;

type LibraryImageGenerator = (input: {
  plannedAsset: PlannedLibraryAsset;
  userRequest: string;
  libraryDirectory: string;
  attachments: ChatImageAttachment[];
}) => Promise<{
  content: Buffer;
  mimeType: string;
}>;

type RunLibraryTurnOptions = {
  onProgress?: (event: RunProgressEvent) => void;
  planner?: LibraryPlanner;
  imageGenerator?: LibraryImageGenerator;
};

export async function ensureLibraryScaffold(dataDirectory: string) {
  const libraryDirectory = getLibraryDirectory(dataDirectory);

  await Promise.all([
    mkdir(getGeneratedAssetsDirectory(libraryDirectory), { recursive: true }),
    mkdir(getReferenceImagesDirectory(libraryDirectory), { recursive: true }),
    mkdir(getLibraryMessagesDirectory(libraryDirectory), { recursive: true }),
  ]);

  await ensureJsonFile(getLibraryFilePath(libraryDirectory), {
    schemaVersion: LIBRARY_SCHEMA_VERSION,
    assets: [],
    updatedAt: new Date().toISOString(),
  } satisfies LibraryFile);
  await ensureJsonFile(getConversationsFilePath(libraryDirectory), {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations: [],
  } satisfies ConversationsFile);

  return libraryDirectory;
}

export async function saveLibraryImageAttachments(
  dataDirectory: string,
  files: unknown
): Promise<SaveChatImageAttachmentsResult> {
  if (!Array.isArray(files)) {
    throw new TypeError("Library image attachments are invalid.");
  }

  if (files.length > CHAT_IMAGE_ATTACHMENT_LIMIT) {
    throw new Error(`每轮最多上传 ${CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
  }

  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);
  const uploadId = createUploadId();
  const attachmentsDirectory = path.join(
    getReferenceImagesDirectory(libraryDirectory),
    uploadId
  );
  const attachments: ChatImageAttachment[] = [];

  assertInsideDirectory(attachmentsDirectory, libraryDirectory);
  await mkdir(attachmentsDirectory, { recursive: true });

  for (const [index, file] of files.entries()) {
    const normalizedFile = normalizeLibraryReferenceImageFile(file);
    const fileName = `${String(index + 1).padStart(2, "0")}-${normalizedFile.name}`;
    const targetPath = path.join(attachmentsDirectory, fileName);
    const relativePath = path.posix.join(
      "assets",
      "references",
      uploadId,
      fileName
    );

    assertInsideDirectory(targetPath, libraryDirectory);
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

export async function listLibraryAssets(dataDirectory: string) {
  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);
  const libraryFile = await readLibraryFile(libraryDirectory);

  return withLibraryAssetUrls(libraryDirectory, libraryFile.assets);
}

export async function listLibraryConversations(
  dataDirectory: string
): Promise<ConversationSummary[]> {
  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);
  const conversationsFile = await readConversationsFile(libraryDirectory);

  return sortConversations(conversationsFile.conversations);
}

export async function loadLibraryConversation(
  dataDirectory: string,
  conversationId: unknown
): Promise<ConversationDetail> {
  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);
  const conversation = await findConversation(libraryDirectory, conversationId);

  return {
    conversation,
    messages: await readConversationMessagesForDisplay(
      libraryDirectory,
      conversation.id
    ),
  };
}

export async function runLibraryTurn(
  dataDirectory: string,
  payload: unknown,
  options: RunLibraryTurnOptions = {}
): Promise<LibraryRunTurnResult> {
  const normalizedPayload = normalizeLibraryRunTurnPayload(payload);
  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);
  const conversationsFile = await readConversationsFile(libraryDirectory);
  const existingConversation = conversationsFile.conversations.find(
    (conversation) => conversation.id === normalizedPayload.conversationId
  );
  const startedAt = new Date();
  const runId = createRunId(startedAt);
  const baseConversation: ConversationSummary = existingConversation ?? {
    id: normalizedPayload.conversationId,
    title: summarizeTitle(normalizedPayload.userRequest),
    createdAt: startedAt.toISOString(),
    updatedAt: startedAt.toISOString(),
    status: "active",
    context: { selectionPaths: ["library/library.json"], chips: [] },
  };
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

  await appendConversationMessages(libraryDirectory, baseConversation.id, [
    userMessage,
  ]);

  const planner = options.planner ?? runCodexLibraryPlanner;
  const imageGenerator = options.imageGenerator ?? generateImageWithOpenAI;
  const plannerResult = await planner({
    userRequest: normalizedPayload.userRequest,
    libraryDirectory,
    attachments: normalizedPayload.attachments ?? [],
    resumeThreadId: baseConversation.codexThreadId,
    onProgress: options.onProgress,
  });
  const plannedAssets = normalizePlannedAssets(plannerResult.value.assets);
  const createdAssets: GeneratedLibraryAsset[] = [];

  for (const [index, plannedAsset] of plannedAssets.entries()) {
    options.onProgress?.(
      createProgressEvent(
        "tool",
        "in_progress",
        `正在生成素材 ${index + 1}/${plannedAssets.length}`,
        plannedAsset.title,
        new Date().toISOString(),
        `image_${runId}_${index}_start`
      )
    );

    const generatedImage = await imageGenerator({
      plannedAsset,
      userRequest: normalizedPayload.userRequest,
      libraryDirectory,
      attachments: normalizedPayload.attachments ?? [],
    });
    const asset = await saveGeneratedLibraryAsset({
      libraryDirectory,
      plannedAsset,
      generatedImage,
      conversationId: baseConversation.id,
      runId,
    });

    createdAssets.push(asset);
    options.onProgress?.(
      createProgressEvent(
        "tool",
        "completed",
        `已生成素材 ${index + 1}/${plannedAssets.length}`,
        asset.title,
        new Date().toISOString(),
        `image_${runId}_${index}_done`
      )
    );
  }

  const reply = buildLibraryReply(
    normalizeString(plannerResult.value.reply, "已完成这轮素材整理。"),
    createdAssets.length
  );
  const conversation = updateConversation(baseConversation, {
    updatedAt: new Date().toISOString(),
    status: createdAssets.length > 0 ? "completed" : "active",
    codexThreadId: plannerResult.threadId ?? baseConversation.codexThreadId,
    codexSessionPath:
      plannerResult.sessionPath ?? baseConversation.codexSessionPath,
    runId,
    lastUserRequest: normalizedPayload.userRequest,
  });
  const assistantMessage: ChatMessage = {
    id: `${runId}-assistant`,
    role: "assistant",
    content: reply,
    createdAt: conversation.updatedAt,
    conversationId: conversation.id,
    runId,
    changedFiles: createdAssets.map(
      (asset): ChangedFileSummary => ({
        path: normalizeRelativePath(asset.path) || asset.path,
        kind: "add",
        source: "filesystem_diff",
      })
    ),
    canRestore: false,
  };

  await appendConversationMessages(libraryDirectory, conversation.id, [
    assistantMessage,
  ]);
  const conversations = await upsertConversation(
    libraryDirectory,
    conversationsFile,
    conversation
  );
  const libraryFile = await readLibraryFile(libraryDirectory);

  return {
    conversation,
    conversations,
    messages: await readConversationMessagesForDisplay(
      libraryDirectory,
      conversation.id
    ),
    runId,
    reply,
    assets: withLibraryAssetUrls(libraryDirectory, libraryFile.assets),
    createdAssets: withLibraryAssetUrls(libraryDirectory, createdAssets),
  };
}

export async function addLibraryAssetToProject(
  dataDirectory: string,
  projectId: unknown,
  assetId: unknown
): Promise<AddLibraryAssetToProjectResult> {
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalizedAssetId = normalizeLibraryAssetId(assetId);
  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);
  const projectDirectory = getProjectDirectory(dataDirectory, normalizedProjectId);
  const libraryFile = await readLibraryFile(libraryDirectory);
  const libraryAsset = libraryFile.assets.find(
    (asset) => asset.id === normalizedAssetId
  );

  if (!libraryAsset) {
    throw new Error("找不到这个素材。");
  }

  const sourcePath = resolveLibraryAssetPath(libraryDirectory, libraryAsset.path);
  const extension = extensionForMimeType(libraryAsset.mimeType);

  if (!extension) {
    throw new Error("这个素材格式暂时不能加入项目。");
  }

  const projectAssetId = `library-${libraryAsset.id}`;
  const relativeTargetPath = path.posix.join(
    "assets",
    "generated",
    `${projectAssetId}${extension}`
  );
  const targetPath = path.join(projectDirectory, ...relativeTargetPath.split("/"));

  assertInsideDirectory(targetPath, projectDirectory);
  const document = await readProject(dataDirectory, normalizedProjectId);
  const existingAsset = document.assets.find(
    (asset) => asset.id === projectAssetId
  );

  if (existingAsset) {
    const updatedLibraryAsset = await linkLibraryAssetToProject(
      libraryDirectory,
      libraryAsset.id,
      normalizedProjectId
    );

    return {
      asset: existingAsset,
      libraryAsset: withLibraryAssetUrl(libraryDirectory, updatedLibraryAsset),
    };
  }

  await mkdir(path.dirname(targetPath), { recursive: true });
  await copyFile(sourcePath, targetPath);
  const now = new Date().toISOString();
  const fileStats = await stat(targetPath);
  const asset: Asset = {
    id: projectAssetId,
    type: "decoration",
    origin: "ai",
    title: field(libraryAsset.title, "ai", true, [libraryAsset.id]),
    ...(libraryAsset.description
      ? {
          description: field(libraryAsset.description, "ai", true, [
            libraryAsset.id,
          ]),
        }
      : {}),
    file: {
      path: relativeTargetPath,
      mimeType: libraryAsset.mimeType,
      sizeBytes: fileStats.size,
    },
    people: field<string[]>([], "ai", true, [libraryAsset.id]),
    tags: field(libraryAsset.tags, "ai", true, [libraryAsset.id]),
    suggestedUses: field(["decoration"], "ai", true, [libraryAsset.id]),
    createdAt: now,
    updatedAt: now,
  };

  await updateProjectDocument(dataDirectory, normalizedProjectId, (currentDocument) => ({
    ...currentDocument,
    assets: currentDocument.assets.some((currentAsset) => currentAsset.id === asset.id)
      ? currentDocument.assets
      : [...currentDocument.assets, asset],
    updatedAt: now,
  }));
  const updatedLibraryAsset = await linkLibraryAssetToProject(
    libraryDirectory,
    libraryAsset.id,
    normalizedProjectId
  );

  return {
    asset,
    libraryAsset: withLibraryAssetUrl(libraryDirectory, updatedLibraryAsset),
  };
}

function getLibraryDirectory(dataDirectory: string) {
  return path.join(dataDirectory, "library");
}

function getGeneratedAssetsDirectory(libraryDirectory: string) {
  return path.join(libraryDirectory, "assets", "generated");
}

function getReferenceImagesDirectory(libraryDirectory: string) {
  return path.join(libraryDirectory, "assets", "references");
}

function getLibraryRunsDirectory(libraryDirectory: string) {
  return path.join(libraryDirectory, "runs");
}

function getLibraryMessagesDirectory(libraryDirectory: string) {
  return path.join(getLibraryRunsDirectory(libraryDirectory), "messages");
}

function getLibraryFilePath(libraryDirectory: string) {
  return path.join(libraryDirectory, "library.json");
}

function getConversationsFilePath(libraryDirectory: string) {
  return path.join(getLibraryRunsDirectory(libraryDirectory), "conversations.json");
}

function getMessagesFilePath(libraryDirectory: string, conversationId: string) {
  return path.join(
    getLibraryMessagesDirectory(libraryDirectory),
    `${normalizeConversationId(conversationId)}.json`
  );
}

async function ensureJsonFile(filePath: string, value: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await access(filePath).catch(() =>
    writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8")
  );
}

async function readLibraryFile(libraryDirectory: string): Promise<LibraryFile> {
  const content = await readFile(getLibraryFilePath(libraryDirectory), "utf8").catch(
    () => ""
  );

  if (!content.trim()) {
    return {
      schemaVersion: LIBRARY_SCHEMA_VERSION,
      assets: [],
      updatedAt: new Date().toISOString(),
    };
  }

  return normalizeLibraryFile(JSON.parse(content));
}

async function writeLibraryFile(
  libraryDirectory: string,
  libraryFile: LibraryFile
) {
  await writeFile(
    getLibraryFilePath(libraryDirectory),
    `${JSON.stringify(
      {
        schemaVersion: LIBRARY_SCHEMA_VERSION,
        assets: libraryFile.assets.map(stripLibraryAssetPreviewUrl),
        updatedAt: libraryFile.updatedAt,
      } satisfies LibraryFile,
      null,
      2
    )}\n`,
    "utf8"
  );
}

async function saveGeneratedLibraryAsset({
  conversationId,
  generatedImage,
  libraryDirectory,
  plannedAsset,
  runId,
}: {
  libraryDirectory: string;
  plannedAsset: PlannedLibraryAsset;
  generatedImage: { content: Buffer; mimeType: string };
  conversationId: string;
  runId: string;
}) {
  if (!GENERATED_ASSET_MIME_TYPES.has(generatedImage.mimeType)) {
    throw new Error("图片生成结果格式不受支持。");
  }

  const extension = extensionForMimeType(generatedImage.mimeType);

  if (!extension) {
    throw new Error("图片生成结果格式不受支持。");
  }

  const now = new Date().toISOString();
  const assetId = createLibraryAssetId(now);
  const fileName = `${assetId}${extension}`;
  const relativePath = path.posix.join("assets", "generated", fileName);
  const targetPath = path.join(libraryDirectory, ...relativePath.split("/"));

  assertInsideDirectory(targetPath, libraryDirectory);
  await mkdir(path.dirname(targetPath), { recursive: true });
  await writeFile(targetPath, generatedImage.content);

  const asset: GeneratedLibraryAsset = {
    id: assetId,
    title: plannedAsset.title,
    ...(plannedAsset.description ? { description: plannedAsset.description } : {}),
    prompt: plannedAsset.prompt,
    tags: plannedAsset.tags,
    category: plannedAsset.category,
    path: relativePath,
    mimeType: generatedImage.mimeType,
    sizeBytes: generatedImage.content.byteLength,
    sourceConversationId: conversationId,
    sourceRunId: runId,
    linkedProjectIds: [],
    createdAt: now,
    updatedAt: now,
  };
  const libraryFile = await readLibraryFile(libraryDirectory);

  await writeLibraryFile(libraryDirectory, {
    schemaVersion: LIBRARY_SCHEMA_VERSION,
    assets: [asset, ...libraryFile.assets],
    updatedAt: now,
  });

  return withLibraryAssetUrl(libraryDirectory, asset);
}

async function linkLibraryAssetToProject(
  libraryDirectory: string,
  assetId: string,
  projectId: string
) {
  const libraryFile = await readLibraryFile(libraryDirectory);
  const asset = libraryFile.assets.find((candidate) => candidate.id === assetId);

  if (!asset) {
    throw new Error("找不到这个素材。");
  }

  const linkedProjectIds = asset.linkedProjectIds?.includes(projectId)
    ? asset.linkedProjectIds
    : [...(asset.linkedProjectIds ?? []), projectId];
  const updatedAsset: GeneratedLibraryAsset = {
    ...asset,
    linkedProjectIds,
    updatedAt: new Date().toISOString(),
  };

  await writeLibraryFile(libraryDirectory, {
    schemaVersion: LIBRARY_SCHEMA_VERSION,
    assets: libraryFile.assets.map((candidate) =>
      candidate.id === assetId ? updatedAsset : candidate
    ),
    updatedAt: updatedAsset.updatedAt,
  });

  return updatedAsset;
}

async function readConversationsFile(
  libraryDirectory: string
): Promise<ConversationsFile> {
  const content = await readFile(
    getConversationsFilePath(libraryDirectory),
    "utf8"
  ).catch(() => "");

  if (!content.trim()) {
    return {
      schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
      conversations: [],
    };
  }

  return normalizeConversationsFile(JSON.parse(content));
}

async function writeConversationsFile(
  libraryDirectory: string,
  conversationsFile: ConversationsFile
) {
  await writeJsonFile(getConversationsFilePath(libraryDirectory), {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations: sortConversations(conversationsFile.conversations),
  } satisfies ConversationsFile);
}

async function upsertConversation(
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
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations,
  });

  return sortConversations(conversations);
}

async function findConversation(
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

async function appendConversationMessages(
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

async function readConversationMessages(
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

async function readConversationMessagesForDisplay(
  libraryDirectory: string,
  conversationId: string
) {
  const messages = await readConversationMessages(libraryDirectory, conversationId);

  return messages.map((message) => ({
    ...message,
    ...(message.attachments?.length
      ? {
          attachments: message.attachments.map((attachment) =>
            withLibraryReferenceAttachmentUrl(libraryDirectory, attachment)
          ),
        }
      : {}),
  }));
}

async function writeMessagesFile(
  libraryDirectory: string,
  conversationId: string,
  messages: ChatMessage[]
) {
  await writeJsonFile(getMessagesFilePath(libraryDirectory, conversationId), {
    schemaVersion: 1,
    messages,
  } satisfies MessagesFile);
}

async function runCodexLibraryPlanner({
  attachments,
  libraryDirectory,
  onProgress,
  resumeThreadId,
  userRequest,
}: {
  userRequest: string;
  libraryDirectory: string;
  attachments: ChatImageAttachment[];
  resumeThreadId?: string;
  onProgress?: (event: RunProgressEvent) => void;
}): Promise<LibraryPlannerResult> {
  const { Codex } = await import("@openai/codex-sdk");
  const abortController = new AbortController();
  const timeout = setTimeout(() => abortController.abort(), RUN_TIMEOUT_MS);

  try {
    const codex = new Codex(getCodexOptions());
    const threadOptions = getCodexThreadOptions(libraryDirectory);
    const thread = resumeThreadId
      ? codex.resumeThread(resumeThreadId, threadOptions)
      : codex.startThread(threadOptions);
    const streamedTurn = await thread.runStreamed(
      buildCodexInput(
        renderLibraryAssetGenerationPrompt({
          reference_images: formatReferenceImagesForPrompt(attachments),
          user_request: userRequest,
        }),
        attachments,
        libraryDirectory
      ),
      {
        outputSchema: libraryPlannerOutputSchema,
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
        `Codex 素材规划超过 ${formatDuration(RUN_TIMEOUT_MS)}，已自动停止。`
      );
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function buildCodexInput(
  instruction: string,
  attachments: ChatImageAttachment[],
  libraryDirectory: string
): Input {
  if (attachments.length === 0) {
    return instruction;
  }

  return [
    { type: "text", text: instruction },
    ...attachments.map((attachment) => ({
      type: "local_image" as const,
      path: resolveLibraryReferenceAttachmentPath(libraryDirectory, attachment),
    })),
  ];
}

function formatReferenceImagesForPrompt(attachments: ChatImageAttachment[]) {
  if (attachments.length === 0) {
    return "- none";
  }

  return attachments
    .map((attachment) =>
      [
        `- image: ${attachment.name}`,
        `source=${attachment.path}`,
        `mime=${attachment.mimeType}`,
        `size=${attachment.size}`,
      ].join(" | ")
    )
    .join("\n");
}

async function collectCodexJsonFromStream(
  events: AsyncIterable<ThreadEvent>,
  onProgress?: (event: RunProgressEvent) => void
): Promise<Omit<LibraryPlannerResult, "threadId">> {
  let finalResponse = "";
  let usage: Usage | null = null;
  let turnFailure: { message: string } | null = null;

  for await (const event of events) {
    const progressEvent = mapCodexThreadEventToProgress(event);

    if (progressEvent) {
      onProgress?.(progressEvent);
    }

    if (event.type === "item.completed" && event.item.type === "agent_message") {
      finalResponse = event.item.text;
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
  };
}

async function generateImageWithOpenAI({
  attachments,
  libraryDirectory,
  plannedAsset,
}: {
  plannedAsset: PlannedLibraryAsset;
  userRequest: string;
  libraryDirectory: string;
  attachments: ChatImageAttachment[];
}) {
  const apiKey = process.env.OPENAI_API_KEY || process.env.CODEX_API_KEY;

  if (!apiKey) {
    throw new Error("缺少 OPENAI_API_KEY，无法生成素材图片。");
  }

  const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1")
    .replace(/\/+$/u, "");
  const response =
    attachments.length > 0
      ? await editImageWithOpenAI({
          apiKey,
          baseUrl,
          libraryDirectory,
          plannedAsset,
          attachments,
        })
      : await generateImageFromPromptWithOpenAI({
          apiKey,
          baseUrl,
          plannedAsset,
        });
  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(parseOpenAIError(responseText, response.status));
  }

  const parsed = JSON.parse(responseText) as {
    data?: Array<{ b64_json?: string; url?: string }>;
  };
  const image = parsed.data?.[0];

  if (image?.b64_json) {
    return {
      content: Buffer.from(image.b64_json, "base64"),
      mimeType: "image/png",
    };
  }

  if (image?.url) {
    const imageResponse = await fetch(image.url);
    const arrayBuffer = await imageResponse.arrayBuffer();

    if (!imageResponse.ok) {
      throw new Error("图片已生成，但下载生成结果失败。");
    }

    return {
      content: Buffer.from(arrayBuffer),
      mimeType:
        imageResponse.headers.get("content-type")?.split(";")[0] || "image/png",
    };
  }

  throw new Error("图片生成接口没有返回可保存的图片。");
}

async function generateImageFromPromptWithOpenAI({
  apiKey,
  baseUrl,
  plannedAsset,
}: {
  apiKey: string;
  baseUrl: string;
  plannedAsset: PlannedLibraryAsset;
}) {
  return fetch(`${baseUrl}/images/generations`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.NEPAL_STUDIO_IMAGE_MODEL || DEFAULT_IMAGE_MODEL,
      prompt: plannedAsset.prompt,
      size: process.env.NEPAL_STUDIO_IMAGE_SIZE || DEFAULT_IMAGE_SIZE,
      output_format: "png",
    }),
  });
}

async function editImageWithOpenAI({
  apiKey,
  attachments,
  baseUrl,
  libraryDirectory,
  plannedAsset,
}: {
  apiKey: string;
  baseUrl: string;
  libraryDirectory: string;
  plannedAsset: PlannedLibraryAsset;
  attachments: ChatImageAttachment[];
}) {
  const formData = new FormData();

  formData.set("model", process.env.NEPAL_STUDIO_IMAGE_MODEL || DEFAULT_IMAGE_MODEL);
  formData.set("prompt", plannedAsset.prompt);
  formData.set("size", process.env.NEPAL_STUDIO_IMAGE_SIZE || DEFAULT_IMAGE_SIZE);
  formData.set("output_format", "png");

  for (const attachment of attachments) {
    const filePath = resolveLibraryReferenceAttachmentPath(
      libraryDirectory,
      attachment
    );
    const content = await readFile(filePath);

    formData.append(
      "image[]",
      new Blob([content], { type: attachment.mimeType }),
      attachment.name
    );
  }

  return fetch(`${baseUrl}/images/edits`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });
}

const libraryPlannerOutputSchema = {
  type: "object",
  properties: {
    action: {
      type: "string",
      enum: ["created", "question", "suggestion"],
    },
    reply: { type: "string" },
    summary: { type: "string" },
    assets: {
      type: "array",
      maxItems: 6,
      items: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          category: {
            type: "string",
            enum: [
              "sticker",
              "background",
              "texture",
              "border",
              "mechanism",
              "other",
            ],
          },
          tags: {
            type: "array",
            items: { type: "string" },
          },
          prompt: { type: "string" },
        },
        required: ["title", "description", "category", "tags", "prompt"],
        additionalProperties: false,
      },
    },
  },
  required: ["action", "reply", "summary", "assets"],
  additionalProperties: false,
} as const;

function parseCodexJsonResult(value: string): LibraryPlannerResult["value"] {
  try {
    const parsed = JSON.parse(value);

    return isRecord(parsed)
      ? parsed
      : { action: "suggestion", reply: value, summary: value, assets: [] };
  } catch {
    return { action: "suggestion", reply: value, summary: value, assets: [] };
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
        "Codex 素材规划失败",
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
): RunProgressEvent | null {
  const status = itemProgressStatus(item, eventType);

  switch (item.type) {
    case "reasoning":
      return createProgressEvent(
        "reasoning",
        status,
        status === "completed" ? "已规划素材方向" : "正在规划素材方向",
        item.text,
        createdAt,
        item.id
      );
    case "command_execution":
      return createProgressEvent(
        "command",
        status,
        status === "completed" ? "素材规划检查完成" : "正在检查素材上下文",
        item.command,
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
    case "agent_message":
      return createProgressEvent(
        "message",
        status,
        status === "completed" ? "已生成素材说明" : "正在整理素材说明",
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
          : "正在收尾素材规划",
        item.items
          .slice(0, 4)
          .map((todo) => `${todo.completed ? "已完成" : "待处理"}：${todo.text}`)
          .join("\n"),
        createdAt,
        item.id
      );
    }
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

function getCodexThreadOptions(libraryDirectory: string): ThreadOptions {
  return {
    approvalPolicy: "never",
    modelReasoningEffort: "medium",
    networkAccessEnabled: false,
    sandboxMode: "read-only",
    skipGitRepoCheck: true,
    webSearchMode: "disabled",
    workingDirectory: libraryDirectory,
  };
}

function getCodexOptions(): CodexOptions {
  const apiKey = process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY;

  return apiKey ? { apiKey } : {};
}

function normalizeLibraryRunTurnPayload(payload: unknown): LibraryRunTurnPayload {
  if (!isRecord(payload)) {
    throw new TypeError("Library turn payload is invalid.");
  }

  return {
    conversationId: normalizeConversationId(payload.conversationId),
    userRequest: normalizeRequiredText(payload.userRequest, "素材需求不能为空。"),
    attachments: normalizeLibraryImageAttachments(payload.attachments),
  };
}

function normalizeLibraryFile(value: unknown): LibraryFile {
  if (!isRecord(value) || !Array.isArray(value.assets)) {
    return {
      schemaVersion: LIBRARY_SCHEMA_VERSION,
      assets: [],
      updatedAt: new Date().toISOString(),
    };
  }

  return {
    schemaVersion: LIBRARY_SCHEMA_VERSION,
    assets: value.assets
      .map(normalizeGeneratedLibraryAsset)
      .filter((asset): asset is GeneratedLibraryAsset => asset !== null),
    updatedAt:
      typeof value.updatedAt === "string"
        ? value.updatedAt
        : new Date().toISOString(),
  };
}

function normalizeGeneratedLibraryAsset(
  value: unknown
): GeneratedLibraryAsset | null {
  if (!isRecord(value)) {
    return null;
  }

  const id =
    typeof value.id === "string" && value.id.trim()
      ? value.id.trim().slice(0, 160)
      : "";
  const title =
    typeof value.title === "string" && value.title.trim()
      ? value.title.trim().slice(0, 120)
      : "";
  const prompt =
    typeof value.prompt === "string" && value.prompt.trim()
      ? value.prompt.trim().slice(0, 4000)
      : "";
  const normalizedPath = normalizeRelativePath(
    typeof value.path === "string" ? value.path : ""
  );
  const mimeType =
    typeof value.mimeType === "string" &&
    GENERATED_ASSET_MIME_TYPES.has(value.mimeType)
      ? value.mimeType
      : "";

  if (!id || !title || !prompt || !normalizedPath || !mimeType) {
    return null;
  }

  return {
    id,
    title,
    ...(typeof value.description === "string" && value.description.trim()
      ? { description: value.description.trim().slice(0, 500) }
      : {}),
    prompt,
    tags: normalizeStringArray(value.tags, 12),
    category: normalizeLibraryAssetCategory(value.category),
    path: normalizedPath,
    mimeType,
    ...(typeof value.sizeBytes === "number" && Number.isFinite(value.sizeBytes)
      ? { sizeBytes: Math.max(0, Math.round(value.sizeBytes)) }
      : {}),
    ...(typeof value.sourceConversationId === "string" &&
    value.sourceConversationId.trim()
      ? { sourceConversationId: value.sourceConversationId.trim().slice(0, 160) }
      : {}),
    ...(typeof value.sourceRunId === "string" && value.sourceRunId.trim()
      ? { sourceRunId: value.sourceRunId.trim().slice(0, 160) }
      : {}),
    linkedProjectIds: normalizeStringArray(value.linkedProjectIds, 100),
    createdAt:
      typeof value.createdAt === "string"
        ? value.createdAt
        : new Date().toISOString(),
    updatedAt:
      typeof value.updatedAt === "string"
        ? value.updatedAt
        : typeof value.createdAt === "string"
          ? value.createdAt
          : new Date().toISOString(),
  };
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

function normalizePlannedAssets(value: unknown): PlannedLibraryAsset[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((asset): PlannedLibraryAsset | null => {
      if (!isRecord(asset)) {
        return null;
      }

      const title =
        typeof asset.title === "string" && asset.title.trim()
          ? asset.title.trim().slice(0, 120)
          : "";
      const prompt =
        typeof asset.prompt === "string" && asset.prompt.trim()
          ? asset.prompt.trim().slice(0, 4000)
          : "";

      if (!title || !prompt) {
        return null;
      }

      return {
        title,
        ...(typeof asset.description === "string" && asset.description.trim()
          ? { description: asset.description.trim().slice(0, 500) }
          : {}),
        prompt,
        tags: normalizeStringArray(asset.tags, 8),
        category: normalizeLibraryAssetCategory(asset.category),
      };
    })
    .filter((asset): asset is PlannedLibraryAsset => asset !== null)
    .slice(0, 6);
}

function normalizeLibraryAssetCategory(value: unknown): LibraryAssetCategory {
  return typeof value === "string" &&
    LIBRARY_ASSET_CATEGORIES.has(value as LibraryAssetCategory)
    ? (value as LibraryAssetCategory)
    : "other";
}

function normalizeStringArray(value: unknown, limit: number) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((entry): entry is string => typeof entry === "string")
    .map((entry) => entry.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, limit);
}

function normalizeLibraryReferenceImageFile(value: unknown) {
  if (!isRecord(value)) {
    throw new TypeError("Library reference image is invalid.");
  }

  const mimeType = typeof value.mimeType === "string" ? value.mimeType : "";
  const sourceName = typeof value.name === "string" ? value.name : "image.png";
  const extension = extensionForMimeType(mimeType);
  const content = Buffer.from(value.content as ArrayBuffer);
  const size = typeof value.size === "number" ? value.size : content.byteLength;

  if (!LIBRARY_REFERENCE_IMAGE_MIME_TYPES.has(mimeType) || !extension) {
    throw new Error("素材生成参考图只支持 png、jpg 和 webp。");
  }

  if (size > CHAT_IMAGE_ATTACHMENT_MAX_BYTES) {
    throw new Error(
      `单张图片不能超过 ${Math.round(CHAT_IMAGE_ATTACHMENT_MAX_BYTES / 1024 / 1024)}MB。`
    );
  }

  return {
    name: `${safeAssetBaseName(path.parse(sourceName).name)}${extension}`,
    mimeType,
    size,
    content,
  };
}

function normalizeLibraryImageAttachments(value: unknown): ChatImageAttachment[] {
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

      const normalizedPath = normalizeLibraryReferenceAttachmentRelativePath(
        attachment.path
      );
      const mimeType =
        typeof attachment.mimeType === "string" &&
        LIBRARY_REFERENCE_IMAGE_MIME_TYPES.has(attachment.mimeType)
          ? attachment.mimeType
          : undefined;
      const size =
        typeof attachment.size === "number" && Number.isFinite(attachment.size)
          ? Math.max(0, Math.round(attachment.size))
          : 0;

      if (!normalizedPath || !mimeType || !isLibraryReferenceImageFile(normalizedPath)) {
        return null;
      }

      return {
        id:
          typeof attachment.id === "string" && attachment.id.trim()
            ? attachment.id.trim().slice(0, 160)
            : `library-image-${index + 1}`,
        type: "image",
        name:
          typeof attachment.name === "string" && attachment.name.trim()
            ? attachment.name.trim().slice(0, 160)
            : path.basename(normalizedPath),
        mimeType,
        size,
        path: normalizedPath,
      };
    })
    .filter((attachment): attachment is ChatImageAttachment => attachment !== null);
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
    context: { selectionPaths: ["library/library.json"], chips: [] },
  };
}

function withLibraryAssetUrls(
  libraryDirectory: string,
  assets: GeneratedLibraryAsset[]
) {
  return assets.map((asset) => withLibraryAssetUrl(libraryDirectory, asset));
}

function withLibraryAssetUrl(
  libraryDirectory: string,
  asset: GeneratedLibraryAsset
): GeneratedLibraryAsset {
  return {
    ...asset,
    url: localFileUrl(
      resolveLibraryAssetPath(libraryDirectory, asset.path),
      asset.updatedAt
    ),
  };
}

function withLibraryReferenceAttachmentUrl(
  libraryDirectory: string,
  attachment: ChatImageAttachment
): ChatImageAttachment {
  return {
    ...attachment,
    url: localFileUrl(
      resolveLibraryReferenceAttachmentPath(libraryDirectory, attachment)
    ),
  };
}

function stripLibraryAssetPreviewUrl(asset: GeneratedLibraryAsset) {
  return Object.fromEntries(
    Object.entries(asset).filter(([key]) => key !== "url")
  ) as GeneratedLibraryAsset;
}

function resolveLibraryAssetPath(libraryDirectory: string, relativePath: string) {
  const normalizedPath = normalizeRelativePath(relativePath);

  if (!normalizedPath || !normalizedPath.startsWith("assets/generated/")) {
    throw new Error("Library asset path is invalid.");
  }

  const absolutePath = path.join(libraryDirectory, ...normalizedPath.split("/"));

  assertInsideDirectory(absolutePath, libraryDirectory);
  return absolutePath;
}

function resolveLibraryReferenceAttachmentPath(
  libraryDirectory: string,
  attachment: ChatImageAttachment
) {
  const normalizedPath = normalizeLibraryReferenceAttachmentRelativePath(
    attachment.path
  );

  if (!normalizedPath || !isLibraryReferenceImageFile(normalizedPath)) {
    throw new Error("Library reference image path is invalid.");
  }

  const absolutePath = path.join(libraryDirectory, ...normalizedPath.split("/"));

  assertInsideDirectory(absolutePath, libraryDirectory);
  return absolutePath;
}

function localFileUrl(filePath: string, version?: string) {
  const url = `nepal-local://asset?path=${encodeURIComponent(filePath)}`;

  return version ? `${url}&v=${encodeURIComponent(version)}` : url;
}

function field<T>(
  value: T,
  origin: "ai" | "user",
  confirmedByUser: boolean,
  sourceIds?: string[]
) {
  return {
    value,
    origin,
    confirmedByUser,
    ...(sourceIds?.length ? { sourceIds } : {}),
  };
}

function buildLibraryReply(reply: string, createdCount: number) {
  if (createdCount === 0) {
    return reply;
  }

  return `${reply}\n\n已生成 ${createdCount} 个素材，已经放进全局素材库。`;
}

function parseOpenAIError(responseText: string, status: number) {
  try {
    const parsed = JSON.parse(responseText) as {
      error?: { message?: string };
    };
    const message = parsed.error?.message;

    if (message?.trim()) {
      return message.trim();
    }
  } catch {
    // Fall through to generic message.
  }

  return `图片生成失败（HTTP ${status}）。`;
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

function normalizeLibraryReferenceAttachmentRelativePath(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  const normalized = normalizeRelativePath(value);
  return normalized.startsWith("assets/references/") ? normalized : "";
}

function normalizeProjectId(value: unknown) {
  if (typeof value !== "string") {
    throw new TypeError("Project id is invalid.");
  }

  assertProjectId(value);
  return value;
}

function normalizeLibraryAssetId(value: unknown) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,180}$/.test(value)) {
    throw new TypeError("Library asset id is invalid.");
  }

  return value;
}

function normalizeConversationId(value: unknown) {
  if (typeof value !== "string" || !/^[a-zA-Z0-9_-]{1,160}$/.test(value)) {
    throw new TypeError("Conversation id is invalid.");
  }

  return value;
}

function createLibraryAssetId(now = new Date().toISOString()) {
  return `asset-${now.replace(/\D/g, "").slice(0, 14)}-${randomUUID().slice(0, 8)}`;
}

function createUploadId(now = new Date()) {
  return `upload-${now.toISOString().replace(/\D/g, "").slice(0, 14)}-${randomUUID().slice(0, 8)}`;
}

function createRunId(now = new Date()) {
  return `${now.toISOString().replace(/\D/g, "").slice(0, 14)}-${randomUUID().slice(0, 8)}`;
}

function summarizeTitle(content: string) {
  const firstLine = content.trim().split(/\r?\n/)[0]?.trim() ?? "";

  if (!firstLine) {
    return "未命名素材对话";
  }

  return firstLine.length > 18 ? `${firstLine.slice(0, 18)}...` : firstLine;
}

function sortConversations(conversations: ConversationSummary[]) {
  return [...conversations].sort(
    (left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt)
  );
}

function extensionForMimeType(mimeType: string) {
  switch (mimeType) {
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

function isLibraryReferenceImageFile(fileName: string) {
  return LIBRARY_REFERENCE_IMAGE_EXTENSIONS.has(
    path.extname(fileName).toLowerCase()
  );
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
    id: `library_progress_${sourceId}`,
    kind,
    status,
    title,
    ...(detail?.trim() ? { detail: compactProgressDetail(detail) } : {}),
    createdAt,
  };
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

async function writeJsonFile(filePath: string, value: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
