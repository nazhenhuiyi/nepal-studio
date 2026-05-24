import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { isRecord } from "@shared/data/record";
import type {
  Asset,
  AssetFileExif,
  ChatImageAttachment,
  ChatImageAttachmentMode,
  Field,
  SaveChatImageAttachmentsResult,
} from "@shared/types";
import {
  CHAT_IMAGE_ATTACHMENT_MIME_TYPES,
  PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT,
} from "@shared/types";
import {
  createTimestampedId,
  normalizeRelativePath,
} from "../common/normalization";
import { assertInsideDirectory } from "../project/project-paths";

const CHAT_IMAGE_MIME_TYPE_SET = new Set<string>(CHAT_IMAGE_ATTACHMENT_MIME_TYPES);
const IMAGE_EXTENSIONS = new Set([".gif", ".jpeg", ".jpg", ".png", ".webp"]);
const TIFF_TYPE_SIZES = new Map<number, number>([
  [1, 1],
  [2, 1],
  [3, 2],
  [4, 4],
  [5, 8],
  [7, 1],
]);

export async function saveChatImageAttachmentsToProject(
  projectDirectory: string,
  files: unknown,
  mode: ChatImageAttachmentMode = "reference"
): Promise<SaveChatImageAttachmentsResult> {
  if (!Array.isArray(files)) {
    throw new TypeError("Chat image attachments are invalid.");
  }

  if (files.length > PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT) {
    throw new Error(`每轮最多上传 ${PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
  }

  const uploadId = createUploadId();
  const isProjectAssetMode = mode === "project-asset";
  const assetsDirectory = isProjectAssetMode
    ? path.join(projectDirectory, "assets", "original", uploadId)
    : path.join(projectDirectory, "assets", "references", "chat", uploadId);
  const attachments: ChatImageAttachment[] = [];
  const assets: Asset[] = [];

  assertInsideDirectory(assetsDirectory, projectDirectory);
  await mkdir(assetsDirectory, { recursive: true });

  for (const [index, file] of files.entries()) {
    const normalizedFile = normalizeChatAttachmentFile(file);
    const fileName = `${String(index + 1).padStart(2, "0")}-${normalizedFile.name}`;
    const targetPath = path.join(assetsDirectory, fileName);
    const relativePath = isProjectAssetMode
      ? path.posix.join("assets", "original", uploadId, fileName)
      : path.posix.join("assets", "references", "chat", uploadId, fileName);
    const assetId = createUploadAssetId(uploadId, index);
    const imageMetadata = readImageMetadata(
      normalizedFile.content,
      normalizedFile.mimeType
    );

    assertInsideDirectory(targetPath, projectDirectory);
    await writeFile(targetPath, normalizedFile.content);

    if (isProjectAssetMode) {
      const asset: Asset = {
        id: assetId,
        type: "photo",
        origin: "user",
        title: field(normalizedFile.title, "ai", false, [assetId]),
        file: {
          path: relativePath,
          mimeType: normalizedFile.mimeType,
          ...imageMetadata,
          sizeBytes: normalizedFile.size,
        },
        people: field<string[]>([], "ai", false, [assetId]),
        tags: field<string[]>([], "ai", false, [assetId]),
        suggestedUses: field<Asset["suggestedUses"]["value"]>([], "ai", false, [
          assetId,
        ]),
        createdAt: uploadTimestampFromId(uploadId),
        updatedAt: uploadTimestampFromId(uploadId),
      };

      assets.push(asset);
    }

    attachments.push({
      id: `${uploadId}-${index + 1}`,
      type: "image",
      mode,
      ...(isProjectAssetMode ? { assetId } : {}),
      name: normalizedFile.name,
      mimeType: normalizedFile.mimeType,
      size: normalizedFile.size,
      path: relativePath,
      ...(imageMetadata.exif ? { exif: imageMetadata.exif } : {}),
      url: localFileUrl(targetPath, "sdr"),
    });
  }

  return { attachments, assets };
}

export function normalizeChatImageAttachments(value: unknown): ChatImageAttachment[] {
  if (!Array.isArray(value)) {
    return [];
  }

  if (value.length > PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT) {
    throw new Error(`每轮最多上传 ${PROJECT_CHAT_IMAGE_ATTACHMENT_LIMIT} 张图片。`);
  }

  return value.map(normalizeChatImageAttachment);
}

function normalizeChatImageAttachment(attachment: unknown): ChatImageAttachment {
  if (!isRecord(attachment) || attachment.type !== "image") {
    throw new TypeError("Chat image attachment is invalid.");
  }

  const normalizedPath = normalizeChatAttachmentRelativePath(attachment.path);
  const mimeType =
    typeof attachment.mimeType === "string" &&
    CHAT_IMAGE_MIME_TYPE_SET.has(attachment.mimeType)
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
  const assetId =
    typeof attachment.assetId === "string" && isSafeAssetId(attachment.assetId)
      ? attachment.assetId.trim().slice(0, 180)
      : "";
  const exif = normalizeAttachmentExif(attachment.exif);

  if (!id || !name || !normalizedPath || !mimeType || !isImageFile(normalizedPath)) {
    throw new TypeError("Chat image attachment is invalid.");
  }

  return {
    id,
    type: "image",
    mode: normalizeAttachmentMode(attachment.mode, normalizedPath, assetId),
    name,
    mimeType,
    size:
      typeof attachment.size === "number" && Number.isFinite(attachment.size)
        ? Math.max(0, Math.round(attachment.size))
        : 0,
    path: normalizedPath,
    ...(assetId ? { assetId } : {}),
    ...(exif ? { exif } : {}),
    ...(typeof attachment.url === "string" && attachment.url.startsWith("data:image/")
      ? { url: attachment.url }
      : {}),
  };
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

  assertInsideDirectory(absolutePath, projectDirectory);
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
  const title = titleFromSourceName(sourceName);

  if (!CHAT_IMAGE_MIME_TYPE_SET.has(mimeType) || !extension) {
    throw new Error("Only png, jpg, webp, and gif images can be attached.");
  }

  return {
    name: `${safeAssetBaseName(path.parse(sourceName).name)}${extension}`,
    title,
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
  return normalized.startsWith("assets/original/") ||
    normalized.startsWith("assets/references/chat/")
    ? normalized
    : "";
}

function normalizeAttachmentMode(
  value: unknown,
  normalizedPath: string,
  assetId: string
): ChatImageAttachmentMode {
  if (value === "reference" || value === "project-asset") {
    return value;
  }

  return normalizedPath.startsWith("assets/original/") || assetId
    ? "project-asset"
    : "reference";
}

function isImageFile(fileName: string) {
  return IMAGE_EXTENSIONS.has(path.extname(fileName).toLowerCase());
}

function createUploadId() {
  return createTimestampedId("upload");
}

function createUploadAssetId(uploadId: string, index: number) {
  return `asset_${uploadId.replace(/[^a-zA-Z0-9]+/g, "_")}_${index + 1}`;
}

function uploadTimestampFromId(uploadId: string) {
  const match = /upload-(\d{14})-/u.exec(uploadId);

  if (!match) {
    return new Date().toISOString();
  }

  const value = match[1];
  const year = value.slice(0, 4);
  const month = value.slice(4, 6);
  const day = value.slice(6, 8);
  const hour = value.slice(8, 10);
  const minute = value.slice(10, 12);
  const second = value.slice(12, 14);

  return `${year}-${month}-${day}T${hour}:${minute}:${second}.000Z`;
}

function titleFromSourceName(sourceName: string) {
  const title = path.parse(sourceName).name.trim().slice(0, 80);

  return title || "上传图片";
}

function field<T>(
  value: T,
  origin: "ai" | "user",
  confirmedByUser: boolean,
  sourceIds?: string[]
): Field<T> {
  return {
    value,
    origin,
    confirmedByUser,
    ...(sourceIds?.length ? { sourceIds } : {}),
  };
}

function isSafeAssetId(value: string) {
  return /^[a-zA-Z0-9_-]{1,180}$/u.test(value.trim());
}

function localFileUrl(filePath: string, variant?: "sdr") {
  const params = new URLSearchParams({ path: filePath });

  if (variant) {
    params.set("variant", variant);
  }

  return `nepal-local://asset?${params.toString()}`;
}

function normalizeAttachmentExif(value: unknown): AssetFileExif | null {
  if (!isRecord(value)) {
    return null;
  }

  const exif: AssetFileExif = {};
  const capturedAt = typeof value.capturedAt === "string"
    ? value.capturedAt.trim().slice(0, 64)
    : "";
  const cameraMake = typeof value.cameraMake === "string"
    ? value.cameraMake.trim().slice(0, 120)
    : "";
  const cameraModel = typeof value.cameraModel === "string"
    ? value.cameraModel.trim().slice(0, 120)
    : "";

  if (capturedAt) {
    exif.capturedAt = capturedAt;
  }

  if (cameraMake) {
    exif.cameraMake = cameraMake;
  }

  if (cameraModel) {
    exif.cameraModel = cameraModel;
  }

  if (
    typeof value.orientation === "number" &&
    Number.isInteger(value.orientation) &&
    value.orientation >= 1 &&
    value.orientation <= 8
  ) {
    exif.orientation = value.orientation;
  }

  if (isRecord(value.gps)) {
    const latitude = value.gps.latitude;
    const longitude = value.gps.longitude;
    const altitudeMeters = value.gps.altitudeMeters;

    if (
      typeof latitude === "number" &&
      Number.isFinite(latitude) &&
      latitude >= -90 &&
      latitude <= 90 &&
      typeof longitude === "number" &&
      Number.isFinite(longitude) &&
      longitude >= -180 &&
      longitude <= 180
    ) {
      exif.gps = {
        latitude,
        longitude,
        ...(typeof altitudeMeters === "number" && Number.isFinite(altitudeMeters)
          ? { altitudeMeters }
          : {}),
      };
    }
  }

  return Object.keys(exif).length > 0 ? exif : null;
}

function readImageMetadata(content: Buffer, mimeType: string) {
  const dimensions = readImageDimensions(content, mimeType);
  const exif = readImageExif(content, mimeType);

  return {
    ...(dimensions ? dimensions : {}),
    ...(exif ? { exif } : {}),
  };
}

function readImageDimensions(content: Buffer, mimeType: string) {
  if (mimeType === "image/png" && content.length >= 24 && isPng(content)) {
    return {
      width: content.readUInt32BE(16),
      height: content.readUInt32BE(20),
    };
  }

  if (mimeType === "image/gif" && content.length >= 10 && isGif(content)) {
    return {
      width: content.readUInt16LE(6),
      height: content.readUInt16LE(8),
    };
  }

  if (mimeType === "image/jpeg") {
    return readJpegDimensions(content);
  }

  if (mimeType === "image/webp") {
    return readWebPDimensions(content);
  }

  return null;
}

function readImageExif(content: Buffer, mimeType: string): AssetFileExif | null {
  if (mimeType === "image/jpeg") {
    const segments = readJpegSegments(content, 0xe1);

    for (const segment of segments) {
      const exif = readExifPayload(segment);
      if (exif) {
        return exif;
      }
    }

    return null;
  }

  if (mimeType === "image/png") {
    return readPngExif(content);
  }

  if (mimeType === "image/webp") {
    return readWebPExif(content);
  }

  return null;
}

function isPng(content: Buffer) {
  return content.subarray(0, 8).equals(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  );
}

function isGif(content: Buffer) {
  return content.subarray(0, 6).toString("ascii") === "GIF87a" ||
    content.subarray(0, 6).toString("ascii") === "GIF89a";
}

function readJpegDimensions(content: Buffer) {
  if (content.length < 4 || content[0] !== 0xff || content[1] !== 0xd8) {
    return null;
  }

  let offset = 2;

  while (offset + 9 < content.length) {
    if (content[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const marker = content[offset + 1];
    const length = content.readUInt16BE(offset + 2);

    if (length < 2) {
      return null;
    }

    if (isJpegStartOfFrame(marker)) {
      return {
        height: content.readUInt16BE(offset + 5),
        width: content.readUInt16BE(offset + 7),
      };
    }

    offset += 2 + length;
  }

  return null;
}

function isJpegStartOfFrame(marker: number) {
  return (
    marker >= 0xc0 &&
    marker <= 0xcf &&
    marker !== 0xc4 &&
    marker !== 0xc8 &&
    marker !== 0xcc
  );
}

function readJpegSegments(content: Buffer, markerToFind: number) {
  const segments: Buffer[] = [];

  if (content.length < 4 || content[0] !== 0xff || content[1] !== 0xd8) {
    return segments;
  }

  let offset = 2;

  while (offset + 4 <= content.length) {
    if (content[offset] !== 0xff) {
      offset += 1;
      continue;
    }

    const marker = content[offset + 1];

    if (marker === 0xda || marker === 0xd9) {
      break;
    }

    if (marker >= 0xd0 && marker <= 0xd7) {
      offset += 2;
      continue;
    }

    const length = content.readUInt16BE(offset + 2);

    if (length < 2 || offset + 2 + length > content.length) {
      break;
    }

    if (marker === markerToFind) {
      segments.push(content.subarray(offset + 4, offset + 2 + length));
    }

    offset += 2 + length;
  }

  return segments;
}

function readPngExif(content: Buffer): AssetFileExif | null {
  for (const chunk of readPngChunks(content)) {
    if (chunk.type === "eXIf") {
      const exif = readExifPayload(chunk.data);

      if (exif) {
        return exif;
      }
    }
  }

  return null;
}

function readPngChunks(content: Buffer) {
  const chunks: Array<{ type: string; data: Buffer }> = [];

  if (!isPng(content)) {
    return chunks;
  }

  let offset = 8;

  while (offset + 12 <= content.length) {
    const length = content.readUInt32BE(offset);
    const type = content.subarray(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;

    if (length < 0 || dataEnd + 4 > content.length) {
      break;
    }

    chunks.push({
      type,
      data: content.subarray(dataStart, dataEnd),
    });

    offset = dataEnd + 4;

    if (type === "IEND") {
      break;
    }
  }

  return chunks;
}

function readWebPDimensions(content: Buffer) {
  for (const chunk of readWebPChunks(content)) {
    if (chunk.type === "VP8X" && chunk.data.length >= 10) {
      return {
        width: 1 + readUInt24LE(chunk.data, 4),
        height: 1 + readUInt24LE(chunk.data, 7),
      };
    }

    if (chunk.type === "VP8L" && chunk.data.length >= 5 && chunk.data[0] === 0x2f) {
      return {
        width: 1 + (((chunk.data[2] & 0x3f) << 8) | chunk.data[1]),
        height: 1 + (((chunk.data[4] & 0x0f) << 10) |
          (chunk.data[3] << 2) |
          ((chunk.data[2] & 0xc0) >> 6)),
      };
    }

    if (
      chunk.type === "VP8 " &&
      chunk.data.length >= 10 &&
      chunk.data[3] === 0x9d &&
      chunk.data[4] === 0x01 &&
      chunk.data[5] === 0x2a
    ) {
      return {
        width: chunk.data.readUInt16LE(6) & 0x3fff,
        height: chunk.data.readUInt16LE(8) & 0x3fff,
      };
    }
  }

  return null;
}

function readWebPExif(content: Buffer): AssetFileExif | null {
  for (const chunk of readWebPChunks(content)) {
    if (chunk.type === "EXIF") {
      const exif = readExifPayload(chunk.data);

      if (exif) {
        return exif;
      }
    }
  }

  return null;
}

function readWebPChunks(content: Buffer) {
  const chunks: Array<{ type: string; data: Buffer }> = [];

  if (
    content.length < 12 ||
    content.subarray(0, 4).toString("ascii") !== "RIFF" ||
    content.subarray(8, 12).toString("ascii") !== "WEBP"
  ) {
    return chunks;
  }

  let offset = 12;

  while (offset + 8 <= content.length) {
    const type = content.subarray(offset, offset + 4).toString("ascii");
    const length = content.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;

    if (length < 0 || dataEnd > content.length) {
      break;
    }

    chunks.push({
      type,
      data: content.subarray(dataStart, dataEnd),
    });

    offset = dataEnd + (length % 2);
  }

  return chunks;
}

function readExifPayload(content: Buffer): AssetFileExif | null {
  const exifPrefix = Buffer.from("Exif\0\0", "binary");
  const tiffContent = content.subarray(0, exifPrefix.length).equals(exifPrefix)
    ? content.subarray(exifPrefix.length)
    : content;

  return readTiffExif(tiffContent);
}

function readUInt24LE(content: Buffer, offset: number) {
  return content[offset] | (content[offset + 1] << 8) | (content[offset + 2] << 16);
}

type TiffReader = {
  content: Buffer;
  littleEndian: boolean;
};

type TiffEntry = {
  type: number;
  count: number;
  valueStart: number;
  byteLength: number;
};

function readTiffExif(content: Buffer): AssetFileExif | null {
  if (content.length < 8) {
    return null;
  }

  const byteOrder = content.subarray(0, 2).toString("ascii");
  const reader: TiffReader = {
    content,
    littleEndian: byteOrder === "II",
  };

  if (byteOrder !== "II" && byteOrder !== "MM") {
    return null;
  }

  if (readTiffUInt16(reader, 2) !== 42) {
    return null;
  }

  const ifd0 = readTiffIfd(reader, readTiffUInt32(reader, 4));
  const exifIfdPointer = readTiffNumber(ifd0.get(0x8769), reader);
  const gpsIfdPointer = readTiffNumber(ifd0.get(0x8825), reader);
  const exifIfd = exifIfdPointer
    ? readTiffIfd(reader, exifIfdPointer)
    : new Map<number, TiffEntry>();
  const rawCapturedAt =
    readTiffAscii(exifIfd.get(0x9003), reader) ??
    readTiffAscii(exifIfd.get(0x9004), reader) ??
    readTiffAscii(ifd0.get(0x0132), reader);
  const capturedAt = normalizeExifDate(
    rawCapturedAt,
    readTiffAscii(exifIfd.get(0x9011), reader)
  );
  const exif: AssetFileExif = {
    ...(capturedAt ? { capturedAt } : {}),
    ...fieldIfPresent("cameraMake", readTiffAscii(ifd0.get(0x010f), reader)),
    ...fieldIfPresent("cameraModel", readTiffAscii(ifd0.get(0x0110), reader)),
    ...orientationIfPresent(readTiffNumber(ifd0.get(0x0112), reader)),
  };
  const gps = gpsIfdPointer
    ? readTiffGps(readTiffIfd(reader, gpsIfdPointer), reader)
    : null;

  return normalizeAttachmentExif({
    ...exif,
    ...(gps ? { gps } : {}),
  });
}

function fieldIfPresent<K extends "cameraMake" | "cameraModel">(
  key: K,
  value: string | null
): Pick<AssetFileExif, K> | Record<string, never> {
  return value ? { [key]: value } as Pick<AssetFileExif, K> : {};
}

function orientationIfPresent(value: number | null) {
  return value && value >= 1 && value <= 8 ? { orientation: value } : {};
}

function readTiffIfd(reader: TiffReader, offset: number) {
  const entries = new Map<number, TiffEntry>();

  if (!Number.isInteger(offset) || offset < 0 || offset + 2 > reader.content.length) {
    return entries;
  }

  const count = readTiffUInt16(reader, offset);

  for (let index = 0; index < count; index += 1) {
    const entryOffset = offset + 2 + index * 12;

    if (entryOffset + 12 > reader.content.length) {
      break;
    }

    const tag = readTiffUInt16(reader, entryOffset);
    const type = readTiffUInt16(reader, entryOffset + 2);
    const itemCount = readTiffUInt32(reader, entryOffset + 4);
    const valueOffset = readTiffUInt32(reader, entryOffset + 8);
    const typeSize = TIFF_TYPE_SIZES.get(type);

    if (!typeSize) {
      continue;
    }

    const byteLength = typeSize * itemCount;
    const valueStart = byteLength <= 4 ? entryOffset + 8 : valueOffset;

    if (
      byteLength < 0 ||
      valueStart < 0 ||
      valueStart + byteLength > reader.content.length
    ) {
      continue;
    }

    entries.set(tag, {
      type,
      count: itemCount,
      valueStart,
      byteLength,
    });
  }

  return entries;
}

function readTiffAscii(entry: TiffEntry | undefined, reader: TiffReader) {
  if (!entry || entry.type !== 2 || entry.byteLength <= 0) {
    return null;
  }

  const value = reader.content
    .subarray(entry.valueStart, entry.valueStart + entry.byteLength)
    .toString("ascii")
    .replace(/\0.*$/u, "")
    .trim();

  return value || null;
}

function readTiffNumber(entry: TiffEntry | undefined, reader: TiffReader) {
  if (!entry || entry.count < 1) {
    return null;
  }

  if (entry.type === 3 && entry.valueStart + 2 <= reader.content.length) {
    return readTiffUInt16(reader, entry.valueStart);
  }

  if (entry.type === 4 && entry.valueStart + 4 <= reader.content.length) {
    return readTiffUInt32(reader, entry.valueStart);
  }

  if (entry.type === 1 && entry.valueStart < reader.content.length) {
    return reader.content[entry.valueStart];
  }

  return null;
}

function readTiffGps(
  entries: Map<number, TiffEntry>,
  reader: TiffReader
): AssetFileExif["gps"] | null {
  const latitudeRef = readTiffAscii(entries.get(0x0001), reader);
  const latitude = readGpsCoordinate(
    readTiffRationals(entries.get(0x0002), reader),
    latitudeRef
  );
  const longitudeRef = readTiffAscii(entries.get(0x0003), reader);
  const longitude = readGpsCoordinate(
    readTiffRationals(entries.get(0x0004), reader),
    longitudeRef
  );

  if (latitude === null || longitude === null) {
    return null;
  }

  const altitudeRef = readTiffNumber(entries.get(0x0005), reader);
  const altitude = readTiffRationals(entries.get(0x0006), reader)[0];

  return {
    latitude,
    longitude,
    ...(typeof altitude === "number" && Number.isFinite(altitude)
      ? { altitudeMeters: altitudeRef === 1 ? -altitude : altitude }
      : {}),
  };
}

function readTiffRationals(entry: TiffEntry | undefined, reader: TiffReader) {
  if (!entry || entry.type !== 5 || entry.count < 1) {
    return [];
  }

  const values: number[] = [];

  for (let index = 0; index < entry.count; index += 1) {
    const offset = entry.valueStart + index * 8;

    if (offset + 8 > reader.content.length) {
      break;
    }

    const numerator = readTiffUInt32(reader, offset);
    const denominator = readTiffUInt32(reader, offset + 4);

    if (denominator !== 0) {
      values.push(numerator / denominator);
    }
  }

  return values;
}

function readGpsCoordinate(values: number[], ref: string | null) {
  if (values.length < 3) {
    return null;
  }

  const decimal = values[0] + values[1] / 60 + values[2] / 3600;

  if (!Number.isFinite(decimal)) {
    return null;
  }

  return ref === "S" || ref === "W" ? -decimal : decimal;
}

function normalizeExifDate(value: string | null, offset: string | null) {
  if (!value) {
    return "";
  }

  const match = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/u.exec(
    value.trim()
  );

  if (!match) {
    return value.trim().slice(0, 64);
  }

  const normalized = `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${match[6]}`;
  const trimmedOffset = offset?.trim() ?? "";

  return /^[+-]\d{2}:\d{2}$/u.test(trimmedOffset)
    ? `${normalized}${trimmedOffset}`
    : normalized;
}

function readTiffUInt16(reader: TiffReader, offset: number) {
  return reader.littleEndian
    ? reader.content.readUInt16LE(offset)
    : reader.content.readUInt16BE(offset);
}

function readTiffUInt32(reader: TiffReader, offset: number) {
  return reader.littleEndian
    ? reader.content.readUInt32LE(offset)
    : reader.content.readUInt32BE(offset);
}
