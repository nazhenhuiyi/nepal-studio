import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import type { ChatImageAttachment, RunProgressEvent } from "@shared/types";
import { renderLibraryAssetImageGenerationPrompt } from "@shared/prompts/library-asset-generation";
import {
  createTimestampedId,
  normalizeRelativePath,
} from "../common/normalization";
import { assertInsideDirectory } from "../project/project-paths";
import {
  buildCodexInputWithImages,
  CODEX_RUN_TIMEOUT_MS,
  createDefaultCodexThreadOptions,
  formatDuration,
  type CodexJsonTurnResult,
  type RunCodexJsonTurnInput,
  runCodexJsonTurn,
} from "../codex/codex-runner";
import { mapLibraryCodexThreadEventToProgress } from "../codex-progress";
import {
  formatReferenceImagesForPrompt,
  resolveLibraryReferenceAttachmentPath,
} from "./library-reference-images";

type PlannedLibraryAssetForImageGeneration = {
  category: string;
  description?: string;
  prompt: string;
  tags: string[];
  title: string;
};

export type LibraryImageGeneratorInput = {
  assetCount: number;
  assetIndex: number;
  attachments: ChatImageAttachment[];
  codexJsonTurnRunner?: LibraryCodexJsonTurnRunner;
  libraryDirectory: string;
  onProgress?: (event: RunProgressEvent) => void;
  plannedAsset: PlannedLibraryAssetForImageGeneration;
  resumeThreadId?: string;
  userRequest: string;
};

export type GeneratedLibraryImage = {
  changedFiles?: string[];
  content: Buffer;
  generatedFilePath?: string;
  mimeType: string;
  sessionPath?: string;
  threadId?: string;
};

type CodexGeneratedLibraryImageValue = {
  generatedFilePath: string;
  mimeType?: string;
};

type VerifiedGeneratedLibraryImageInput = {
  expectedOutputPath: string;
  generatedFilePath: string;
  libraryDirectory: string;
  mimeType?: unknown;
};

export type LibraryCodexJsonTurnRunner = <TValue>(
  input: RunCodexJsonTurnInput<TValue>
) => Promise<CodexJsonTurnResult<TValue>>;

const generatedImageOutputSchema = {
  type: "object",
  properties: {
    generatedFilePath: { type: "string" },
    mimeType: { type: "string" },
  },
  required: ["generatedFilePath"],
  additionalProperties: false,
};

const generatedImageMimeTypes = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function generateLibraryImageWithCodex({
  assetCount,
  assetIndex,
  attachments,
  codexJsonTurnRunner = runCodexJsonTurn,
  libraryDirectory,
  onProgress,
  plannedAsset,
  resumeThreadId,
  userRequest,
}: LibraryImageGeneratorInput): Promise<GeneratedLibraryImage> {
  const expectedOutputPath = createExpectedGeneratedLibraryImagePath(
    assetIndex,
    plannedAsset.title
  );

  await prepareExpectedGeneratedLibraryImageFile(
    libraryDirectory,
    expectedOutputPath
  );

  const result = await codexJsonTurnRunner({
    collectChangedFiles: true,
    input: buildCodexInputWithImages(
      renderLibraryAssetImageGenerationPrompt({
        asset_category: plannedAsset.category,
        asset_description: plannedAsset.description || "",
        asset_index: String(assetIndex + 1),
        asset_total: String(assetCount),
        asset_tags: plannedAsset.tags.join(", "),
        asset_title: plannedAsset.title,
        expected_output_path: expectedOutputPath,
        image_prompt: plannedAsset.prompt,
        reference_images: formatReferenceImagesForPrompt(attachments),
        user_request: userRequest,
      }),
      attachments,
      (attachment) =>
        resolveLibraryReferenceAttachmentPath(libraryDirectory, attachment)
    ),
    mapProgressEvent: mapLibraryCodexThreadEventToProgress,
    onProgress,
    outputSchema: generatedImageOutputSchema,
    parseResponse: parseCodexGeneratedImageResult,
    resumeThreadId,
    threadOptions: createDefaultCodexThreadOptions({
      sandboxMode: "workspace-write",
    }),
    timeoutMessage: `Codex 素材图片生成超过 ${formatDuration(CODEX_RUN_TIMEOUT_MS)}，已自动停止。`,
    workingDirectory: libraryDirectory,
  });
  const generatedFilePath = normalizeGeneratedImagePath(
    result.value.generatedFilePath
  );
  const generatedImage = await readVerifiedGeneratedLibraryImage({
    expectedOutputPath,
    generatedFilePath,
    libraryDirectory,
    mimeType: result.value.mimeType,
  });

  return {
    changedFiles: result.changedFiles,
    ...generatedImage,
    sessionPath: result.sessionPath,
    threadId: result.threadId,
  };
}

export function createExpectedGeneratedLibraryImagePath(
  assetIndex: number,
  assetTitle: string
) {
  const fileName = [
    assetIndex + 1,
    safeGeneratedImageStem(assetTitle),
    createTimestampedId("imagegen"),
  ].join("-");

  return path.posix.join("tmp", "imagegen", `${fileName}.png`);
}

async function prepareExpectedGeneratedLibraryImageFile(
  libraryDirectory: string,
  expectedOutputPath: string
) {
  const expectedAbsolutePath = absoluteGeneratedImagePath(
    libraryDirectory,
    expectedOutputPath
  );

  await mkdir(path.dirname(expectedAbsolutePath), { recursive: true });
  await rm(expectedAbsolutePath, { force: true });
}

export async function readVerifiedGeneratedLibraryImage({
  expectedOutputPath,
  generatedFilePath,
  libraryDirectory,
  mimeType,
}: VerifiedGeneratedLibraryImageInput) {
  const normalizedExpectedPath = normalizeGeneratedImagePath(expectedOutputPath);
  const normalizedGeneratedPath = normalizeGeneratedImagePath(generatedFilePath);

  if (normalizedGeneratedPath !== normalizedExpectedPath) {
    throw new Error(
      `Codex 生成的素材图片路径必须是本轮指定输出：${normalizedExpectedPath}。`
    );
  }

  const normalizedMimeType = normalizeGeneratedImageMimeType(
    mimeType,
    normalizedGeneratedPath
  );
  const expectedAbsolutePath = absoluteGeneratedImagePath(
    libraryDirectory,
    normalizedExpectedPath
  );
  let content: Buffer;

  try {
    content = await readFile(expectedAbsolutePath);
  } catch {
    throw new Error(
      `Codex 没有写入本轮指定素材图片：${normalizedExpectedPath}。`
    );
  }

  const detectedMimeType = detectImageMimeType(content);

  if (!detectedMimeType) {
    throw new Error("Codex 生成的素材图片不是可识别的 PNG、JPG 或 WebP。");
  }

  if (detectedMimeType !== normalizedMimeType) {
    throw new Error("Codex 生成的素材图片格式和声明的 mimeType 不一致。");
  }

  return {
    content,
    generatedFilePath: normalizedGeneratedPath,
    mimeType: normalizedMimeType,
  };
}

function absoluteGeneratedImagePath(
  libraryDirectory: string,
  generatedFilePath: string
) {
  const absolutePath = path.join(libraryDirectory, ...generatedFilePath.split("/"));

  assertInsideDirectory(absolutePath, libraryDirectory);

  return absolutePath;
}

function normalizeGeneratedImagePath(value: string) {
  const relativePath = normalizeRelativePath(value);

  if (!relativePath || !relativePath.startsWith("tmp/imagegen/")) {
    throw new Error("Codex 生成的素材图片必须先保存到 tmp/imagegen/。");
  }

  return relativePath;
}

function normalizeGeneratedImageMimeType(value: unknown, generatedFilePath: string) {
  const candidate = typeof value === "string" ? value.trim().toLowerCase() : "";
  const mimeType = candidate || mimeTypeForGeneratedImagePath(generatedFilePath);

  if (!generatedImageMimeTypes.has(mimeType)) {
    throw new Error("Codex 生成的素材图片必须是 PNG、JPG 或 WebP。");
  }

  return mimeType;
}

function mimeTypeForGeneratedImagePath(generatedFilePath: string) {
  switch (path.extname(generatedFilePath).toLowerCase()) {
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".webp":
      return "image/webp";
    default:
      return "image/png";
  }
}

function detectImageMimeType(content: Buffer) {
  if (isStructurallyValidPng(content)) {
    return "image/png";
  }

  if (
    content.length >= 4 &&
    content[0] === 0xff &&
    content[1] === 0xd8 &&
    content[2] === 0xff &&
    content[content.length - 2] === 0xff &&
    content[content.length - 1] === 0xd9
  ) {
    return "image/jpeg";
  }

  if (
    content.length >= 12 &&
    content.toString("ascii", 0, 4) === "RIFF" &&
    content.toString("ascii", 8, 12) === "WEBP" &&
    content.readUInt32LE(4) + 8 === content.length
  ) {
    return "image/webp";
  }

  return null;
}

function isStructurallyValidPng(content: Buffer) {
  if (
    content.length < 20 ||
    content[0] !== 0x89 ||
    content[1] !== 0x50 ||
    content[2] !== 0x4e ||
    content[3] !== 0x47 ||
    content[4] !== 0x0d ||
    content[5] !== 0x0a ||
    content[6] !== 0x1a ||
    content[7] !== 0x0a
  ) {
    return false;
  }

  let offset = 8;

  while (offset + 12 <= content.length) {
    const chunkLength = content.readUInt32BE(offset);
    const chunkType = content.toString("ascii", offset + 4, offset + 8);
    const nextOffset = offset + 12 + chunkLength;

    if (nextOffset > content.length) {
      return false;
    }

    if (chunkType === "IEND") {
      return nextOffset === content.length;
    }

    offset = nextOffset;
  }

  return false;
}

function parseCodexGeneratedImageResult(value: string): CodexGeneratedLibraryImageValue {
  const parsed = JSON.parse(stripJsonCodeFence(value)) as unknown;

  if (!isRecord(parsed)) {
    throw new Error("Codex 图片生成结果必须是 JSON 对象。");
  }

  const generatedFilePath =
    typeof parsed.generatedFilePath === "string"
      ? parsed.generatedFilePath.trim()
      : "";

  if (!generatedFilePath) {
    throw new Error("Codex 图片生成结果缺少 generatedFilePath。");
  }

  return {
    generatedFilePath,
    ...(typeof parsed.mimeType === "string" && parsed.mimeType.trim()
      ? { mimeType: parsed.mimeType.trim() }
      : {}),
  };
}

function stripJsonCodeFence(value: string) {
  const trimmed = value.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/iu.exec(trimmed);

  return match?.[1] ?? trimmed;
}

function safeGeneratedImageStem(value: string) {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/giu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 48);

  return normalized || "library-asset";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
