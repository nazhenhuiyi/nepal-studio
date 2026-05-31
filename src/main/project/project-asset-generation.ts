import { copyFile, mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { isRecord } from "@shared/data/record";
import {
  CHROMA_KEY_CUTOUT_PROMPT,
  CHROMA_KEY_NO_ALPHA_PROMPT,
  CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
  assetCapabilityDefaultsToAlphaOutput,
} from "@shared/asset-recipes";
import {
  ASSET_CAPABILITIES,
  ASSET_SUGGESTED_USES,
  ASSET_TYPES,
  type Asset,
  type AssetCapability,
  type AssetSuggestedUse,
  type AssetType,
  type Field,
  type NepalProjectDocument,
} from "@shared/types";
import {
  createTimestampedId,
  normalizeRelativePath,
} from "../common/normalization";
import {
  assertInsideDirectory,
  assertProjectId,
  getProjectDirectory,
} from "./project-paths";
import {
  readProjectDocument,
  writeProjectDocument,
} from "./project-document-store";
import { assertPngHasUsableTransparency } from "./png-alpha";

const DEFAULT_PROJECT_ASSET_GENERATION_RECIPE_ID = "project-asset-generation";
const DEFAULT_GENERATED_ASSET_MODEL = "codex-image_gen";
const generatedImageMimeTypes = new Map<string, string>([
  [".png", "image/png"],
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".webp", "image/webp"],
] as const);
const assetTypeSet = new Set<string>(ASSET_TYPES);
const assetCapabilitySet = new Set<string>(ASSET_CAPABILITIES);
const assetSuggestedUseSet = new Set<string>(ASSET_SUGGESTED_USES);

export async function prepareProjectAssetGeneration(
  dataDirectory: string,
  projectId: unknown,
  input: unknown
): Promise<ProjectAssetGenerationPreparation> {
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalizedInput = normalizeGenerationInput(input);
  const projectDirectory = getProjectDirectory(dataDirectory, normalizedProjectId);
  const document = await readProjectDocument(dataDirectory, normalizedProjectId);
  const sourceAssets = resolveSourceAssets(document, normalizedInput.sourceAssetIds);
  const plan = buildGenerationPlan(normalizedInput, sourceAssets);

  return {
    generation: {
      output: {
        mimeTypes: plan.transparentBackground
          ? ["image/png"]
          : ["image/png", "image/jpeg", "image/webp"],
        transparentBackground: plan.transparentBackground,
      },
      outputCapability: plan.outputCapability,
      prompt: plan.prompt,
      recipeId: plan.recipeId,
    },
    assetPlan: {
      description: plan.description,
      sourceAssetIds: plan.sourceAssetIds,
      suggestedUses: plan.suggestedUses,
      tags: plan.tags,
      title: plan.title,
      type: plan.assetType,
    },
    sourceAssets: sourceAssets.map((asset) => ({
      absoluteFilePath: resolveProjectAssetFilePath(
        projectDirectory,
        asset.file?.path ?? ""
      ),
      filePath: asset.file?.path ?? "",
      id: asset.id,
      mimeType: asset.file?.mimeType ?? "",
      origin: asset.origin,
      title: fieldText(asset.title) || asset.id,
      type: asset.type,
    })),
  };
}

export async function registerGeneratedProjectAssetFromFile(
  dataDirectory: string,
  projectId: unknown,
  input: unknown
) {
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalizedInput = normalizeRegisterGenerationInput(input);
  const projectDirectory = getProjectDirectory(dataDirectory, normalizedProjectId);
  const sourcePath = resolveGeneratedProjectAssetSourcePath(
    projectDirectory,
    normalizedInput.generatedFilePath
  );
  const extension = path.extname(sourcePath).toLowerCase();
  const mimeType = generatedImageMimeTypes.get(extension);

  if (!mimeType) {
    throw new Error("生成后的项目素材必须是 PNG、JPG 或 WebP 文件。");
  }

  if (normalizedInput.transparentBackground && mimeType !== "image/png") {
    throw new Error("最终 alpha 项目素材必须登记为 PNG 文件。");
  }

  const document = await readProjectDocument(dataDirectory, normalizedProjectId);
  const sourceAssets = resolveSourceAssets(document, normalizedInput.sourceAssetIds);
  const plan = buildGenerationPlan(normalizedInput, sourceAssets);

  if (requiresUsableTransparency(plan)) {
    if (mimeType !== "image/png") {
      throw new Error("透明抠图项目素材必须登记为 PNG 文件。");
    }

    await assertPngHasUsableTransparency(sourcePath, "透明抠图项目素材");
  }

  const fileStats = await stat(sourcePath);
  const now = new Date().toISOString();
  const assetId = createGeneratedProjectAssetId(plan.title, plan.recipeId, now);
  const targetExtension = extension === ".jpeg" ? ".jpg" : extension;
  const relativePath = path.posix.join(
    "assets",
    "generated",
    "project",
    `${assetId}${targetExtension}`
  );
  const targetPath = path.join(projectDirectory, ...relativePath.split("/"));
  const asset = createGeneratedProjectAsset({
    assetId,
    filePath: relativePath,
    fileSize: fileStats.size,
    mimeType,
    model: normalizedInput.model || DEFAULT_GENERATED_ASSET_MODEL,
    now,
    plan,
  });

  assertInsideDirectory(targetPath, projectDirectory);
  await mkdir(path.dirname(targetPath), { recursive: true });

  let didCopyFile = false;

  try {
    await copyFile(sourcePath, targetPath);
    didCopyFile = true;

    const latestDocument = await readProjectDocument(
      dataDirectory,
      normalizedProjectId
    );

    resolveSourceAssets(latestDocument, normalizedInput.sourceAssetIds);

    const result = await writeProjectDocument(dataDirectory, normalizedProjectId, {
      ...latestDocument,
      assets: [...latestDocument.assets, asset],
      updatedAt: now,
    });

    return {
      asset,
      copiedTo: relativePath,
      validation: result.validation,
    };
  } catch (error) {
    if (didCopyFile) {
      await rm(targetPath, { force: true }).catch(() => undefined);
    }

    throw error;
  }
}

export async function registerGeneratedProjectAssetsFromFiles(
  dataDirectory: string,
  projectId: unknown,
  input: unknown
) {
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalizedInput = normalizeRegisterGenerationBatchInput(input);
  const projectDirectory = getProjectDirectory(dataDirectory, normalizedProjectId);
  const sourceFiles = await Promise.all(
    normalizedInput.generatedFilePaths.map(async (generatedFilePath) => {
      const sourcePath = resolveGeneratedProjectAssetSourcePath(
        projectDirectory,
        generatedFilePath
      );
      const extension = path.extname(sourcePath).toLowerCase();
      const mimeType = generatedImageMimeTypes.get(extension);

      if (!mimeType) {
        throw new Error("生成后的项目素材必须是 PNG、JPG 或 WebP 文件。");
      }

      if (normalizedInput.transparentBackground && mimeType !== "image/png") {
        throw new Error("最终 alpha 项目素材必须登记为 PNG 文件。");
      }

      return {
        extension,
        fileStats: await stat(sourcePath),
        mimeType,
        sourcePath,
      };
    })
  );
  const document = await readProjectDocument(dataDirectory, normalizedProjectId);
  const sourceAssets = resolveSourceAssets(document, normalizedInput.sourceAssetIds);
  const basePlan = buildGenerationPlan(normalizedInput, sourceAssets);

  if (requiresUsableTransparency(basePlan)) {
    const nonPngSource = sourceFiles.find(
      (sourceFile) => sourceFile.mimeType !== "image/png"
    );

    if (nonPngSource) {
      throw new Error("透明抠图项目素材必须登记为 PNG 文件。");
    }

    await Promise.all(
      sourceFiles.map((sourceFile) =>
        assertPngHasUsableTransparency(sourceFile.sourcePath, "透明抠图项目素材")
      )
    );
  }

  const now = new Date().toISOString();
  const model = normalizedInput.model || DEFAULT_GENERATED_ASSET_MODEL;
  const entries = sourceFiles.map((sourceFile, index) => {
    const plan = batchUnitPlan(basePlan, index, sourceFiles.length);
    const assetId = createGeneratedProjectAssetId(plan.title, plan.recipeId, now);
    const targetExtension =
      sourceFile.extension === ".jpeg" ? ".jpg" : sourceFile.extension;
    const relativePath = path.posix.join(
      "assets",
      "generated",
      "project",
      `${assetId}${targetExtension}`
    );
    const targetPath = path.join(projectDirectory, ...relativePath.split("/"));
    const asset = createGeneratedProjectAsset({
      assetId,
      filePath: relativePath,
      fileSize: sourceFile.fileStats.size,
      mimeType: sourceFile.mimeType,
      model,
      now,
      plan,
    });

    assertInsideDirectory(targetPath, projectDirectory);

    return {
      asset,
      copiedTo: relativePath,
      sourcePath: sourceFile.sourcePath,
      targetPath,
    };
  });
  const copiedTargetPaths: string[] = [];

  try {
    for (const entry of entries) {
      await mkdir(path.dirname(entry.targetPath), { recursive: true });
      await copyFile(entry.sourcePath, entry.targetPath);
      copiedTargetPaths.push(entry.targetPath);
    }

    const latestDocument = await readProjectDocument(
      dataDirectory,
      normalizedProjectId
    );

    resolveSourceAssets(latestDocument, normalizedInput.sourceAssetIds);

    const result = await writeProjectDocument(dataDirectory, normalizedProjectId, {
      ...latestDocument,
      assets: [...latestDocument.assets, ...entries.map((entry) => entry.asset)],
      updatedAt: now,
    });

    return {
      assets: entries.map((entry) => entry.asset),
      copiedTo: entries.map((entry) => entry.copiedTo),
      validation: result.validation,
    };
  } catch (error) {
    await Promise.all(
      copiedTargetPaths.map((targetPath) =>
        rm(targetPath, { force: true }).catch(() => undefined)
      )
    );

    throw error;
  }
}

type ProjectAssetGenerationInput = {
  assetType?: AssetType;
  description?: string;
  outputCapability?: AssetCapability;
  prompt?: string;
  recipeId?: string;
  sourceAssetIds: string[];
  suggestedUses?: AssetSuggestedUse[];
  tags?: string[];
  title?: string;
  transparentBackground?: boolean;
  userRequest: string;
};

type RegisterProjectAssetGenerationInput = ProjectAssetGenerationInput & {
  generatedFilePath: string;
  model?: string;
};

type RegisterProjectAssetGenerationBatchInput = ProjectAssetGenerationInput & {
  generatedFilePaths: string[];
  model?: string;
};

type ProjectAssetGenerationPlan = {
  assetType: AssetType;
  description: string;
  outputCapability: AssetCapability;
  prompt: string;
  recipeId: string;
  sourceAssetIds: string[];
  suggestedUses: AssetSuggestedUse[];
  tags: string[];
  title: string;
  transparentBackground: boolean;
};

type ProjectAssetGenerationPreparation = {
  assetPlan: {
    description: string;
    sourceAssetIds: string[];
    suggestedUses: AssetSuggestedUse[];
    tags: string[];
    title: string;
    type: AssetType;
  };
  generation: {
    output: {
      mimeTypes: Array<"image/png" | "image/jpeg" | "image/webp">;
      transparentBackground: boolean;
    };
    outputCapability: AssetCapability;
    prompt: string;
    recipeId: string;
  };
  sourceAssets: Array<{
    absoluteFilePath: string;
    filePath: string;
    id: string;
    mimeType: string;
    origin: Asset["origin"];
    title: string;
    type: AssetType;
  }>;
};

function normalizeGenerationInput(input: unknown): ProjectAssetGenerationInput {
  if (!isRecord(input)) {
    throw new TypeError("Project asset generation input must be an object.");
  }

  const userRequest = normalizeString(input.userRequest, 4_000);
  const prompt = normalizeString(input.prompt, 30_000);

  if (!userRequest && !prompt) {
    throw new TypeError("Project asset generation requires userRequest or prompt.");
  }

  return {
    sourceAssetIds: normalizeStringArray(input.sourceAssetIds, 12),
    userRequest,
    ...(prompt ? { prompt } : {}),
    ...normalizeGenerationPlanFields(input),
  };
}

function normalizeRegisterGenerationInput(
  input: unknown
): RegisterProjectAssetGenerationInput {
  const normalizedInput = normalizeGenerationInput(input);

  if (!isRecord(input)) {
    throw new TypeError("Project asset generation input must be an object.");
  }

  const generatedFilePath = normalizeString(input.generatedFilePath, 2_000);
  const model = normalizeString(input.model, 240);

  if (!generatedFilePath) {
    throw new TypeError("registerGeneratedProjectAsset requires generatedFilePath.");
  }

  return {
    ...normalizedInput,
    generatedFilePath,
    ...(model ? { model } : {}),
  };
}

function normalizeRegisterGenerationBatchInput(
  input: unknown
): RegisterProjectAssetGenerationBatchInput {
  const normalizedInput = normalizeGenerationInput(input);

  if (!isRecord(input)) {
    throw new TypeError("Project asset generation input must be an object.");
  }

  const generatedFilePaths = normalizeGeneratedFilePaths(input.generatedFilePaths);
  const model = normalizeString(input.model, 240);

  if (generatedFilePaths.length === 0) {
    throw new TypeError(
      "registerGeneratedProjectAssets requires generatedFilePaths."
    );
  }

  return {
    ...normalizedInput,
    generatedFilePaths,
    ...(model ? { model } : {}),
  };
}

function normalizeGenerationPlanFields(
  input: Record<string, unknown>
): Partial<ProjectAssetGenerationInput> {
  const assetType = normalizeAssetType(input.assetType);
  const description = normalizeString(input.description, 1_000);
  const outputCapability = normalizeAssetCapability(input.outputCapability);
  const recipeId = normalizeId(input.recipeId);
  const suggestedUses = normalizeSuggestedUses(input.suggestedUses);
  const tags = normalizeStringArray(input.tags, 12);
  const title = normalizeString(input.title, 120);
  const transparentBackground =
    typeof input.transparentBackground === "boolean"
      ? input.transparentBackground
      : undefined;

  return {
    ...(assetType ? { assetType } : {}),
    ...(description ? { description } : {}),
    ...(outputCapability ? { outputCapability } : {}),
    ...(recipeId ? { recipeId } : {}),
    ...(suggestedUses.length > 0 ? { suggestedUses } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(title ? { title } : {}),
    ...(transparentBackground !== undefined ? { transparentBackground } : {}),
  };
}

function batchUnitPlan(
  plan: ProjectAssetGenerationPlan,
  index: number,
  total: number
): ProjectAssetGenerationPlan {
  if (total <= 1) {
    return plan;
  }

  const suffix = String(index + 1).padStart(String(total).length, "0");

  return {
    ...plan,
    description: `${plan.description}（第 ${index + 1}/${total} 个）`,
    title: `${plan.title} ${suffix}`,
  };
}

function buildGenerationPlan(
  input: ProjectAssetGenerationInput,
  sourceAssets: Asset[]
): ProjectAssetGenerationPlan {
  const inference = inferGenerationDefaults(input);
  const outputCapability =
    input.outputCapability ?? inference.outputCapability;
  const transparentBackground =
    assetCapabilityDefaultsToAlphaOutput(outputCapability)
      ? true
      : (input.transparentBackground ?? inference.transparentBackground);
  const sourceAssetIds = sourceAssets.map((asset) => asset.id);
  const title = isPlaceholderGenerationTitle(input.title)
    ? inferTitle(input.userRequest, outputCapability)
    : input.title || inferTitle(input.userRequest, outputCapability);
  const description =
    input.description ||
    (sourceAssets.length > 0
      ? `参考 ${sourceAssets.length} 个项目素材生成的视觉素材。`
      : "根据用户描述生成的项目视觉素材。");

  return {
    assetType: input.assetType ?? "decoration",
    description,
    outputCapability,
    prompt: buildPrompt({
      outputCapability,
      prompt: input.prompt,
      sourceAssets,
      transparentBackground,
      userRequest: input.userRequest,
    }),
    recipeId: input.recipeId || DEFAULT_PROJECT_ASSET_GENERATION_RECIPE_ID,
    sourceAssetIds,
    suggestedUses:
      input.suggestedUses ?? suggestedUsesForCapability(outputCapability),
    tags: uniqueStrings([
      ...(input.tags ?? []),
      ...inferredTags(input.userRequest),
      "AI生成",
    ]),
    title,
    transparentBackground,
  };
}

function requiresUsableTransparency(plan: ProjectAssetGenerationPlan) {
  return (
    plan.transparentBackground || plan.outputCapability === "transparent-cutout"
  );
}

function buildPrompt({
  outputCapability,
  prompt,
  sourceAssets,
  transparentBackground,
  userRequest,
}: {
  outputCapability: AssetCapability;
  prompt?: string;
  sourceAssets: Asset[];
  transparentBackground: boolean;
  userRequest: string;
}) {
  const sourceSummary =
    sourceAssets.length > 0
      ? `Use the attached project source images as visual references only: ${sourceAssets
          .map((asset) => fieldText(asset.title) || asset.id)
          .join(", ")}.`
      : "If reference images are attached, use them for visual style, palette, material, or shape inspiration only.";
  const basePrompt =
    prompt ||
    [
      "Create a reusable decorative visual asset for a handmade digital memory book.",
      `User request: ${userRequest}.`,
      sourceSummary,
    ].join(" ");
  const outputInstruction =
    outputCapability === "background-scene"
      ? "Final output must be a complete rectangular visual asset that can be cropped, placed, or used as a page background."
      : transparentBackground
        ? [
            "Final output must be a cutout-ready standalone visual object, with crisp outer contour, generous padding, and no busy surroundings.",
            CHROMA_KEY_CUTOUT_PROMPT,
            CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
            CHROMA_KEY_NO_ALPHA_PROMPT,
          ].join(" ")
        : "Final output must be a complete non-transparent visual asset on an intentional rectangular, card, label, paper, or scene background. Do not leave accidental empty margins or a removable light square around the object.";

  return [
    basePrompt,
    outputInstruction,
    `Intended output capability: ${outputCapability}.`,
    "Keep it decorative and giftable; do not create private memory facts, official documents, readable text, dates, names, logos, watermarks, UI, or page hardware.",
    "Nepal Studio will add editable text and place the asset later.",
  ].join(" ");
}

function createGeneratedProjectAsset({
  assetId,
  filePath,
  fileSize,
  mimeType,
  model,
  now,
  plan,
}: {
  assetId: string;
  filePath: string;
  fileSize: number;
  mimeType: string;
  model: string;
  now: string;
  plan: ProjectAssetGenerationPlan;
}): Asset {
  const capabilities = uniqueCapabilities([
    plan.outputCapability,
    ...(plan.transparentBackground ? ["transparent-cutout" as const] : []),
  ]);

  return {
    id: assetId,
    type: plan.assetType,
    origin: "ai",
    title: field(plan.title, "ai", true, plan.sourceAssetIds),
    description: field(plan.description, "ai", true, plan.sourceAssetIds),
    file: {
      path: filePath,
      mimeType,
      sizeBytes: fileSize,
    },
    people: field<string[]>([], "ai", true, plan.sourceAssetIds),
    tags: field(plan.tags, "ai", true, plan.sourceAssetIds),
    suggestedUses: field(plan.suggestedUses, "ai", true, plan.sourceAssetIds),
    capabilities,
    derivation: {
      sourceAssetIds: plan.sourceAssetIds,
      recipeId: plan.recipeId,
      model,
      prompt: plan.prompt,
      outputCapability: plan.outputCapability,
      createdAt: now,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function resolveSourceAssets(
  document: NepalProjectDocument,
  sourceAssetIds: string[]
) {
  const assetById = new Map(document.assets.map((asset) => [asset.id, asset]));
  const sourceAssets = sourceAssetIds.map((assetId) => {
    const asset = assetById.get(assetId);

    if (!asset) {
      throw new Error(`找不到用于生成的项目素材：${assetId}`);
    }

    if (!asset.file) {
      throw new Error(`项目素材没有可用于生成的文件：${assetId}`);
    }

    return asset;
  });

  return sourceAssets;
}

function resolveProjectAssetFilePath(projectDirectory: string, filePath: string) {
  const normalizedPath = normalizeRelativePath(filePath);

  if (!path.isAbsolute(filePath) && !normalizedPath) {
    throw new Error("素材文件路径无效。");
  }

  const absolutePath = path.isAbsolute(filePath)
    ? filePath
    : path.join(projectDirectory, ...normalizedPath.split("/"));

  assertInsideDirectory(absolutePath, projectDirectory);
  return absolutePath;
}

function resolveGeneratedProjectAssetSourcePath(
  projectDirectory: string,
  generatedFilePath: string
) {
  const imagegenTempDirectory = path.join(projectDirectory, "tmp", "imagegen");
  const absolutePath = path.isAbsolute(generatedFilePath)
    ? path.resolve(generatedFilePath)
    : path.join(
        projectDirectory,
        ...normalizeRelativePath(generatedFilePath).split("/")
      );

  try {
    assertInsideDirectory(absolutePath, imagegenTempDirectory);
  } catch {
    throw new Error("生成后的项目素材必须先保存到 tmp/imagegen/ 再登记。");
  }

  return absolutePath;
}

function inferGenerationDefaults(input: ProjectAssetGenerationInput) {
  const text = `${input.userRequest} ${input.prompt ?? ""}`.toLowerCase();

  if (/(background|scene|texture|paper|背景|纹理|底纸|信纸|场景)/u.test(text)) {
    return {
      outputCapability: "background-scene" as const,
      transparentBackground: false,
    };
  }

  if (/(magnet|冰箱贴)/u.test(text)) {
    return {
      outputCapability: "magnet-card" as const,
      transparentBackground: true,
    };
  }

  if (/(stamp|postmark|postage|邮票|邮戳|纪念章)/u.test(text)) {
    return {
      outputCapability: "stamp" as const,
      transparentBackground: true,
    };
  }

  if (/(card|label|卡片|标签)/u.test(text)) {
    return {
      outputCapability: "label-card" as const,
      transparentBackground: false,
    };
  }

  return {
    outputCapability: "transparent-cutout" as const,
    transparentBackground: true,
  };
}

function inferredTags(userRequest: string) {
  const tags: string[] = [];

  if (/(birthday|生日)/iu.test(userRequest)) {
    tags.push("生日");
  }

  if (/(sticker|贴纸)/iu.test(userRequest)) {
    tags.push("贴纸");
  }

  if (/(magnet|冰箱贴)/iu.test(userRequest)) {
    tags.push("冰箱贴");
  }

  if (/(stamp|邮票|邮戳)/iu.test(userRequest)) {
    tags.push("邮票");
  }

  return tags;
}

function inferTitle(userRequest: string, outputCapability: AssetCapability) {
  const normalizedRequest = userRequest.replace(/\s+/gu, " ").trim();

  if (normalizedRequest) {
    return normalizedRequest.slice(0, 24);
  }

  const titles = {
    "background-scene": "生成背景素材",
    "comic-panel": "生成漫画素材",
    "label-card": "生成标签卡片",
    "magnet-card": "生成冰箱贴",
    "mechanism-skin": "生成机关皮肤",
    "original-photo": "生成图片素材",
    "paper-cut-silhouette": "生成剪纸素材",
    "paper-doll": "生成纸偶素材",
    "photo-card": "生成照片卡片",
    "portrait-character": "生成角色素材",
    stamp: "生成邮票素材",
    "transparent-cutout": "生成贴纸素材",
  } satisfies Record<AssetCapability, string>;

  return titles[outputCapability];
}

function isPlaceholderGenerationTitle(title: string | undefined) {
  if (!title) {
    return false;
  }

  return /^(由登记工具推断|自动推断|工具推断|infer(?:red)? title)$/iu.test(
    title.trim()
  );
}

function suggestedUsesForCapability(
  capability: AssetCapability
): AssetSuggestedUse[] {
  if (capability === "background-scene") {
    return ["cover", "emotion-static", "open-window"];
  }

  if (capability === "photo-card" || capability === "label-card") {
    return ["pocket", "polaroid", "decoration"];
  }

  if (capability === "stamp" || capability === "magnet-card") {
    return ["decoration", "pocket"];
  }

  return ["decoration"];
}

function createGeneratedProjectAssetId(
  title: string,
  recipeId: string,
  now: string
) {
  const timestampId = createTimestampedId("generated");
  const fallbackTime = now.replace(/\D/gu, "").slice(0, 14);
  const safeTitle = safeIdSegment(title).slice(0, 48);
  const safeRecipe = safeIdSegment(recipeId).slice(0, 40);

  return `asset_${safeTitle}_${safeRecipe}_${safeIdSegment(timestampId || fallbackTime)}`;
}

function normalizeAssetType(value: unknown): AssetType | null {
  return typeof value === "string" && assetTypeSet.has(value)
    ? (value as AssetType)
    : null;
}

function normalizeAssetCapability(value: unknown): AssetCapability | null {
  return typeof value === "string" && assetCapabilitySet.has(value)
    ? (value as AssetCapability)
    : null;
}

function normalizeSuggestedUses(value: unknown): AssetSuggestedUse[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return uniqueStrings(
    value.filter(
      (item): item is AssetSuggestedUse =>
        typeof item === "string" && assetSuggestedUseSet.has(item)
    )
  ).slice(0, 12);
}

function normalizeStringArray(value: unknown, limit: number) {
  if (!Array.isArray(value)) {
    return [];
  }

  return uniqueStrings(
    value
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim().slice(0, 120))
      .filter(Boolean)
  ).slice(0, limit);
}

function normalizeGeneratedFilePaths(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  if (value.length > 20) {
    throw new TypeError("registerGeneratedProjectAssets 一次最多登记 20 个素材。");
  }

  return value.map((item, index) => {
    if (typeof item !== "string") {
      throw new TypeError(
        `registerGeneratedProjectAssets generatedFilePaths[${index}] 必须是非空字符串。`
      );
    }

    const trimmed = item.trim();

    if (!trimmed) {
      throw new TypeError(
        `registerGeneratedProjectAssets generatedFilePaths[${index}] 必须是非空字符串。`
      );
    }

    if (trimmed.length > 2_000) {
      throw new TypeError(
        `registerGeneratedProjectAssets generatedFilePaths[${index}] 路径过长。`
      );
    }

    return trimmed;
  });
}

function normalizeProjectId(value: unknown) {
  assertProjectId(value);
  return value;
}

function normalizeId(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 180) : "";
}

function normalizeString(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function uniqueCapabilities(capabilities: AssetCapability[]) {
  return Array.from(new Set(capabilities));
}

function uniqueStrings<T extends string>(values: T[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

function field<T>(
  value: T,
  origin: "ai" | "user" | "metadata",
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

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function safeIdSegment(value: string) {
  return (
    value.replace(/[^a-zA-Z0-9_-]+/gu, "_").replace(/^_+|_+$/gu, "") || "item"
  );
}
