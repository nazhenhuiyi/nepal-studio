import {
  mkdir,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { isRecord } from "@shared/data/record";
import type {
  AddLibraryAssetToProjectResult,
  ChatMessage,
  ChatImageAttachment,
  ConversationDetail,
  ConversationSummary,
  GeneratedLibraryAsset,
  LibraryRunTurnPayload,
  LibraryRunTurnResult,
  RunProgressEvent,
  SaveChatImageAttachmentsResult,
} from "@shared/types";
import {
  CHAT_IMAGE_ATTACHMENT_MAX_BYTES,
  LIBRARY_REFERENCE_IMAGE_ATTACHMENT_LIMIT,
} from "@shared/types";
import {
  CONVERSATIONS_SCHEMA_VERSION,
  createConversationStore,
  fixedConversationContext,
} from "../conversation/conversation-store";
import {
  appendConversationMessage,
  readConversationMessages,
  withLocalAttachmentUrls,
} from "../conversation/message-store";
import {
  createTurnId,
  createTimestampedId,
  normalizeRequiredText,
  summarizeTitle,
} from "../common/normalization";
import { assertInsideDirectory } from "../project/project-paths";
import {
  generateLibraryImageWithCodex,
  type GeneratedLibraryImage,
} from "./library-codex-image-generation";
import {
  runCodexLibraryPlanner,
  type LibraryPlanner,
  type PlannedLibraryAsset,
} from "./library-codex-planner";
import {
  ensureJsonFile,
  ensureLibraryFile,
  extensionForMimeType,
  getGeneratedAssetsDirectory,
  getLibraryDirectory,
  getReferenceImagesDirectory,
  libraryAssetChangedFile,
  localFileUrl,
  readLibraryFile,
  saveGeneratedLibraryAsset,
  withLibraryAssetUrls,
} from "./library-store";
import {
  addLibraryAssetToProjectDocument,
  normalizeLibraryProjectLinkInput,
  unlinkLibraryAssetFromProjectDocument,
} from "./library-project-link";
import {
  isLibraryReferenceImageFile,
  LIBRARY_REFERENCE_IMAGE_MIME_TYPES,
  normalizeLibraryReferenceAttachmentRelativePath,
} from "./library-reference-images";

const libraryConversationStore = createConversationStore({
  missingConversationMessage: "找不到这个素材库对话。",
  normalizeContext: fixedConversationContext({
    selectionPaths: ["library/library.json"],
    chips: [],
  }),
});
const {
  findConversation,
  getConversationsFilePath: getLibraryConversationsFilePath,
  normalizeConversationId,
  readConversationsFile,
  sortConversations,
  upsertConversation,
} = libraryConversationStore;

type LibraryImageGenerator = (input: {
  assetCount: number;
  assetIndex: number;
  attachments: ChatImageAttachment[];
  libraryDirectory: string;
  onProgress?: (event: RunProgressEvent) => void;
  plannedAsset: PlannedLibraryAsset;
  resumeThreadId?: string;
  userRequest: string;
}) => Promise<GeneratedLibraryImage>;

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
  ]);

  await ensureLibraryFile(libraryDirectory);
  await ensureJsonFile(getLibraryConversationsFilePath(libraryDirectory), {
    schemaVersion: CONVERSATIONS_SCHEMA_VERSION,
    conversations: [],
  });

  return libraryDirectory;
}

export async function saveLibraryImageAttachments(
  dataDirectory: string,
  files: unknown
): Promise<SaveChatImageAttachmentsResult> {
  if (!Array.isArray(files)) {
    throw new TypeError("Library image attachments are invalid.");
  }

  if (files.length > LIBRARY_REFERENCE_IMAGE_ATTACHMENT_LIMIT) {
    throw new Error(`每轮最多上传 ${LIBRARY_REFERENCE_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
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
      url: localFileUrl(targetPath, undefined, "sdr"),
    });
  }

  return { attachments, assets: [] };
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
    messages: await readLibraryTranscriptMessagesForDisplay(
      libraryDirectory,
      conversation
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
  const turnId = createTurnId(startedAt);
  const userMessageId = `${turnId}-user`;
  const assistantMessageId = `${turnId}-assistant`;
  const baseConversation: ConversationSummary = existingConversation ?? {
    id: normalizedPayload.conversationId,
    title: summarizeTitle(normalizedPayload.userRequest, "未命名素材对话"),
    createdAt: startedAt.toISOString(),
    updatedAt: startedAt.toISOString(),
    status: "active",
    context: { selectionPaths: ["library/library.json"], chips: [] },
  };
  const userMessage: ChatMessage = {
    id: userMessageId,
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
  });
  const planner = options.planner ?? runCodexLibraryPlanner;
  const imageGenerator = options.imageGenerator ?? generateLibraryImageWithCodex;

  await upsertConversation(libraryDirectory, conversationsFile, startedConversation);
  await appendConversationMessage(libraryDirectory, userMessage);

  const plannerResult = await planner({
    userRequest: normalizedPayload.userRequest,
    libraryDirectory,
    attachments: normalizedPayload.attachments ?? [],
    resumeThreadId: startedConversation.codexThreadId,
    onProgress: options.onProgress,
  });
  const plannedConversation = updateConversation(startedConversation, {
    updatedAt: new Date().toISOString(),
    status: "active",
    codexThreadId: plannerResult.threadId,
    codexSessionPath: plannerResult.sessionPath,
    lastUserRequest: normalizedPayload.userRequest,
  });

  await upsertConversation(
    libraryDirectory,
    await readConversationsFile(libraryDirectory),
    plannedConversation
  );

  const plannedAssets = plannerResult.value.assets;
  const createdAssets: GeneratedLibraryAsset[] = [];
  let latestThreadId = plannerResult.threadId;
  let latestSessionPath = plannerResult.sessionPath;

  for (const [index, plannedAsset] of plannedAssets.entries()) {
    options.onProgress?.(
      createProgressEvent(
        "tool",
        "in_progress",
        `正在生成素材 ${index + 1}/${plannedAssets.length}`,
        plannedAsset.title,
        new Date().toISOString(),
        `image_${turnId}_${index}_start`
      )
    );

    const generatedImage = await imageGenerator({
      assetCount: plannedAssets.length,
      assetIndex: index,
      plannedAsset,
      userRequest: normalizedPayload.userRequest,
      libraryDirectory,
      attachments: normalizedPayload.attachments ?? [],
      resumeThreadId: latestThreadId,
      onProgress: options.onProgress,
    });
    latestThreadId = generatedImage.threadId ?? latestThreadId;
    latestSessionPath = generatedImage.sessionPath ?? latestSessionPath;
    const asset = await saveGeneratedLibraryAsset({
      libraryDirectory,
      plannedAsset,
      generatedImage,
      conversationId: baseConversation.id,
      sourceMessageId: assistantMessageId,
    });

    createdAssets.push(asset);
    options.onProgress?.(
      createProgressEvent(
        "tool",
        "completed",
        `已生成素材 ${index + 1}/${plannedAssets.length}`,
        asset.title,
        new Date().toISOString(),
        `image_${turnId}_${index}_done`
      )
    );
  }

  const reply = buildLibraryReply(plannerResult.value.reply, createdAssets.length);
  const changedFiles = createdAssets.map(libraryAssetChangedFile);
  const assistantMessage: ChatMessage = {
    id: assistantMessageId,
    role: "assistant",
    content: reply,
    createdAt: new Date().toISOString(),
    conversationId: baseConversation.id,
    turnId,
    ...(changedFiles.length ? { changedFiles } : {}),
  };
  const conversation = updateConversation(plannedConversation, {
    updatedAt: new Date().toISOString(),
    status: createdAssets.length > 0 ? "completed" : "active",
    codexThreadId: latestThreadId,
    codexSessionPath: latestSessionPath,
    lastUserRequest: normalizedPayload.userRequest,
  });
  await appendConversationMessage(libraryDirectory, assistantMessage);
  const conversations = await upsertConversation(
    libraryDirectory,
    await readConversationsFile(libraryDirectory),
    conversation
  );
  const libraryFile = await readLibraryFile(libraryDirectory);

  return {
    conversation,
    conversations,
    messages: await readLibraryTranscriptMessagesForDisplay(
      libraryDirectory,
      conversation
    ),
    turnId,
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
  const normalizedInput = normalizeLibraryProjectLinkInput({ assetId, projectId });
  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);

  return addLibraryAssetToProjectDocument({
    assetId: normalizedInput.assetId,
    dataDirectory,
    libraryDirectory,
    projectId: normalizedInput.projectId,
  });
}

export async function unlinkLibraryAssetFromProject(
  dataDirectory: string,
  projectId: unknown,
  assetId: unknown
) {
  const normalizedInput = normalizeLibraryProjectLinkInput({ assetId, projectId });
  const libraryDirectory = await ensureLibraryScaffold(dataDirectory);

  return unlinkLibraryAssetFromProjectDocument({
    assetId: normalizedInput.assetId,
    libraryDirectory,
    projectId: normalizedInput.projectId,
  });
}

async function readLibraryTranscriptMessagesForDisplay(
  libraryDirectory: string,
  conversation: ConversationSummary
) {
  const storedMessages = await readConversationMessages(
    libraryDirectory,
    conversation.id
  );

  return withLocalAttachmentUrls(libraryDirectory, storedMessages);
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

  if (value.length > LIBRARY_REFERENCE_IMAGE_ATTACHMENT_LIMIT) {
    throw new Error(`每轮最多上传 ${LIBRARY_REFERENCE_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
  }

  return value.map(normalizeLibraryImageAttachment);
}

function normalizeLibraryImageAttachment(
  attachment: unknown
): ChatImageAttachment {
  if (!isRecord(attachment) || attachment.type !== "image") {
    throw new TypeError("Library image attachment is invalid.");
  }

  const normalizedPath = normalizeLibraryReferenceAttachmentRelativePath(
    attachment.path
  );
  const mimeType =
    typeof attachment.mimeType === "string" &&
    LIBRARY_REFERENCE_IMAGE_MIME_TYPES.has(attachment.mimeType)
      ? attachment.mimeType
      : "";
  const id =
    typeof attachment.id === "string" && attachment.id.trim()
      ? attachment.id.trim().slice(0, 160)
      : "";
  const name =
    typeof attachment.name === "string" && attachment.name.trim()
      ? attachment.name.trim().slice(0, 160)
      : "";

  if (
    !id ||
    !name ||
    !normalizedPath ||
    !mimeType ||
    !isLibraryReferenceImageFile(normalizedPath)
  ) {
    throw new TypeError("Library image attachment is invalid.");
  }

  return {
    id,
    type: "image",
    name,
    mimeType,
    size:
      typeof attachment.size === "number" && Number.isFinite(attachment.size)
        ? Math.max(0, Math.round(attachment.size))
        : 0,
    path: normalizedPath,
  };
}

function updateConversation(
  conversation: ConversationSummary,
  patch: {
    updatedAt: string;
    status: ConversationSummary["status"];
    codexThreadId: string;
    codexSessionPath: string;
    lastUserRequest: string;
  }
): ConversationSummary {
  return {
    ...conversation,
    updatedAt: patch.updatedAt,
    status: patch.status,
    codexThreadId: patch.codexThreadId,
    codexSessionPath: patch.codexSessionPath,
    lastUserRequest: patch.lastUserRequest,
    context: { selectionPaths: ["library/library.json"], chips: [] },
  };
}

function startConversationRun(
  conversation: ConversationSummary,
  patch: {
    updatedAt: string;
    lastUserRequest: string;
  }
): ConversationSummary {
  return {
    ...conversation,
    updatedAt: patch.updatedAt,
    status: "active",
    lastUserRequest: patch.lastUserRequest,
    context: { selectionPaths: ["library/library.json"], chips: [] },
  };
}

function buildLibraryReply(reply: string, createdCount: number) {
  if (createdCount === 0) {
    return reply;
  }

  return `${reply}\n\n已生成 ${createdCount} 个素材，已经放进全局素材库。`;
}

function createUploadId(now = new Date()) {
  return createTimestampedId("upload", now);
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

function compactProgressDetail(detail: string) {
  const normalized = detail.replace(/\s+/g, " ").trim();
  return normalized.length > 180 ? `${normalized.slice(0, 180)}...` : normalized;
}
