import path from "node:path";
import type { ChatImageAttachment } from "@shared/types";
import { normalizeRelativePath } from "../common/normalization";
import { assertInsideDirectory } from "../project/project-paths";

export const LIBRARY_REFERENCE_IMAGE_MIME_TYPES = new Set([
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

export function normalizeLibraryReferenceAttachmentRelativePath(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  const normalized = normalizeRelativePath(value);
  return normalized.startsWith("assets/references/") ? normalized : "";
}

export function resolveLibraryReferenceAttachmentPath(
  libraryDirectory: string,
  attachment: ChatImageAttachment
) {
  const normalizedPath = normalizeLibraryReferenceAttachmentRelativePath(
    attachment.path
  );

  if (
    !normalizedPath ||
    !isLibraryReferenceImageFile(normalizedPath) ||
    !LIBRARY_REFERENCE_IMAGE_MIME_TYPES.has(attachment.mimeType)
  ) {
    throw new Error("Library reference image path is invalid.");
  }

  const absolutePath = path.join(libraryDirectory, ...normalizedPath.split("/"));

  assertInsideDirectory(absolutePath, libraryDirectory);
  return absolutePath;
}

export function isLibraryReferenceImageFile(fileName: string) {
  return LIBRARY_REFERENCE_IMAGE_EXTENSIONS.has(
    path.extname(fileName).toLowerCase()
  );
}

export function formatReferenceImagesForPrompt(
  attachments: ChatImageAttachment[]
) {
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
