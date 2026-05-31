import {
  access,
  mkdir,
  readFile,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { isRecord } from "@shared/data/record";
import type {
  ChangedFileSummary,
  GeneratedLibraryAsset,
  LibraryFile,
} from "@shared/types";
import { createTimestampedId, normalizeRelativePath } from "../common/normalization";
import { assertInsideDirectory } from "../project/project-paths";
import {
  normalizeLibraryAssetCategory,
  type PlannedLibraryAsset,
} from "./library-codex-planner";

export const LIBRARY_SCHEMA_VERSION = 1;

const GENERATED_ASSET_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export function getLibraryDirectory(dataDirectory: string) {
  return path.join(dataDirectory, "library");
}

export function getGeneratedAssetsDirectory(libraryDirectory: string) {
  return path.join(libraryDirectory, "assets", "generated");
}

export function getReferenceImagesDirectory(libraryDirectory: string) {
  return path.join(libraryDirectory, "assets", "references");
}

export function getLibraryFilePath(libraryDirectory: string) {
  return path.join(libraryDirectory, "library.json");
}

export async function ensureJsonFile(filePath: string, value: unknown) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await access(filePath).catch((error: unknown) => {
    if (!isNodeError(error) || error.code !== "ENOENT") {
      throw error;
    }

    return writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  });
}

export async function ensureLibraryFile(libraryDirectory: string) {
  await ensureJsonFile(getLibraryFilePath(libraryDirectory), {
    schemaVersion: LIBRARY_SCHEMA_VERSION,
    assets: [],
    updatedAt: new Date().toISOString(),
  } satisfies LibraryFile);
}

export async function readLibraryFile(
  libraryDirectory: string
): Promise<LibraryFile> {
  const content = await readFile(
    getLibraryFilePath(libraryDirectory),
    "utf8"
  ).catch((error: unknown) => {
    if (isNodeError(error) && error.code === "ENOENT") {
      return "";
    }

    throw error;
  });

  if (!content.trim()) {
    return {
      schemaVersion: LIBRARY_SCHEMA_VERSION,
      assets: [],
      updatedAt: new Date().toISOString(),
    };
  }

  return normalizeLibraryFile(JSON.parse(content));
}

export async function writeLibraryFile(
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

export async function saveGeneratedLibraryAsset({
  conversationId,
  generatedImage,
  libraryDirectory,
  plannedAsset,
  sourceMessageId,
}: {
  libraryDirectory: string;
  plannedAsset: PlannedLibraryAsset;
  generatedImage: { content: Buffer; mimeType: string };
  conversationId: string;
  sourceMessageId: string;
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
    sourceMessageId,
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

export async function linkLibraryAssetToProject(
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

export async function unlinkLibraryAssetProject(
  libraryDirectory: string,
  assetId: string,
  projectId: string
) {
  const libraryFile = await readLibraryFile(libraryDirectory);
  const asset = libraryFile.assets.find((candidate) => candidate.id === assetId);

  if (!asset || !asset.linkedProjectIds?.includes(projectId)) {
    return false;
  }

  const updatedAsset: GeneratedLibraryAsset = {
    ...asset,
    linkedProjectIds: asset.linkedProjectIds.filter(
      (linkedProjectId) => linkedProjectId !== projectId
    ),
    updatedAt: new Date().toISOString(),
  };

  await writeLibraryFile(libraryDirectory, {
    schemaVersion: LIBRARY_SCHEMA_VERSION,
    assets: libraryFile.assets.map((candidate) =>
      candidate.id === assetId ? updatedAsset : candidate
    ),
    updatedAt: updatedAsset.updatedAt,
  });

  return true;
}

export function withLibraryAssetUrls(
  libraryDirectory: string,
  assets: GeneratedLibraryAsset[]
) {
  return assets.map((asset) => withLibraryAssetUrl(libraryDirectory, asset));
}

export function withLibraryAssetUrl(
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

export function resolveLibraryAssetPath(
  libraryDirectory: string,
  relativePath: string
) {
  const normalizedPath = normalizeRelativePath(relativePath);

  if (!normalizedPath || !normalizedPath.startsWith("assets/generated/")) {
    throw new Error("Library asset path is invalid.");
  }

  const absolutePath = path.join(libraryDirectory, ...normalizedPath.split("/"));

  assertInsideDirectory(absolutePath, libraryDirectory);
  return absolutePath;
}

export function libraryAssetChangedFile(
  asset: GeneratedLibraryAsset
): ChangedFileSummary {
  return {
    path: normalizeRelativePath(asset.path) || asset.path,
    kind: "add",
    source: "filesystem_diff",
  };
}

export function extensionForMimeType(mimeType: string) {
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
    ...(typeof value.sourceMessageId === "string" && value.sourceMessageId.trim()
      ? { sourceMessageId: value.sourceMessageId.trim().slice(0, 180) }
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

function stripLibraryAssetPreviewUrl(asset: GeneratedLibraryAsset) {
  return Object.fromEntries(
    Object.entries(asset).filter(([key]) => key !== "url")
  ) as GeneratedLibraryAsset;
}

export function localFileUrl(filePath: string, version?: string, variant?: "sdr") {
  const params = new URLSearchParams({ path: filePath });

  if (variant) {
    params.set("variant", variant);
  }

  if (version) {
    params.set("v", version);
  }

  return `nepal-local://asset?${params.toString()}`;
}

function createLibraryAssetId(now = new Date().toISOString()) {
  return createTimestampedId("asset", now);
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
