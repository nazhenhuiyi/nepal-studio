import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type {
  ChatImageAttachment,
  SaveChatImageAttachmentsResult,
} from "@shared/types";
import {
  CHAT_IMAGE_ATTACHMENT_LIMIT,
  CHAT_IMAGE_ATTACHMENT_MIME_TYPES,
} from "@shared/types";

const CHAT_IMAGE_MIME_TYPE_SET = new Set<string>(CHAT_IMAGE_ATTACHMENT_MIME_TYPES);
const IMAGE_EXTENSIONS = new Set([".gif", ".jpeg", ".jpg", ".png", ".webp"]);

export async function saveChatImageAttachmentsToProject(
  projectDirectory: string,
  files: unknown
): Promise<SaveChatImageAttachmentsResult> {
  if (!Array.isArray(files)) {
    throw new TypeError("Chat image attachments are invalid.");
  }

  if (files.length > CHAT_IMAGE_ATTACHMENT_LIMIT) {
    throw new Error(`每轮最多上传 ${CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
  }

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

export function normalizeChatImageAttachments(value: unknown): ChatImageAttachment[] {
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

export function resolveChatAttachmentPath(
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

function normalizeChatAttachmentRelativePath(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  const normalized = normalizeRelativePath(value);
  return normalized.startsWith("assets/chat-inputs/") ? normalized : "";
}

function normalizeRelativePath(value: string) {
  const normalized = value.trim().split(path.sep).join("/");

  if (!normalized || normalized.startsWith("/") || normalized.includes("..")) {
    return "";
  }

  return normalized;
}

function isImageFile(fileName: string) {
  return IMAGE_EXTENSIONS.has(path.extname(fileName).toLowerCase());
}

function createUploadId() {
  return `upload-${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}-${randomUUID().slice(0, 8)}`;
}

function assertInsideProject(filePath: string, projectDirectory: string) {
  const resolvedFilePath = path.resolve(filePath);
  const resolvedDirectory = path.resolve(projectDirectory);
  const relativePath = path.relative(resolvedDirectory, resolvedFilePath);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    throw new Error("Path is outside the allowed directory.");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
